import * as path from 'node:path';
import * as fs from 'node:fs';
import { CfnOutput, Duration, RemovalPolicy, Stack, type StackProps } from 'aws-cdk-lib';
import type { Construct } from 'constructs';
import * as cloudfront from 'aws-cdk-lib/aws-cloudfront';
import * as origins from 'aws-cdk-lib/aws-cloudfront-origins';
import * as cognito from 'aws-cdk-lib/aws-cognito';
import * as dynamodb from 'aws-cdk-lib/aws-dynamodb';
import * as apigw from 'aws-cdk-lib/aws-apigatewayv2';
import { HttpJwtAuthorizer } from 'aws-cdk-lib/aws-apigatewayv2-authorizers';
import { HttpLambdaIntegration } from 'aws-cdk-lib/aws-apigatewayv2-integrations';
import * as iam from 'aws-cdk-lib/aws-iam';
import * as lambda from 'aws-cdk-lib/aws-lambda';
import { NodejsFunction, OutputFormat } from 'aws-cdk-lib/aws-lambda-nodejs';
import * as logs from 'aws-cdk-lib/aws-logs';
import * as s3 from 'aws-cdk-lib/aws-s3';
import * as s3deploy from 'aws-cdk-lib/aws-s3-deployment';
import * as sns from 'aws-cdk-lib/aws-sns';
import { PUSH_TOPICS } from '../../shared/content';

/** SSM parameter holding the SNS platform application ARNs; written by `npm run push-setup`. */
export const PUSH_CONFIG_PARAM = '/hiru-calendar/push-platforms';

/** Local address of the admin panel's dev server (`npm run dev` in admin/). */
const ADMIN_DEV_ORIGIN = 'http://localhost:5174';

/**
 * Everything the Hiru Calendar needs in AWS:
 *
 *   Staff ── Admin panel (S3 + CloudFront) ── API (API Gateway + Lambda, Cognito sign-in)
 *                                                │
 *                                   DynamoDB (drafts) ──Publish──> S3 content ──> CloudFront ──> phones
 */
export class HiruCalendarStack extends Stack {
  constructor(scope: Construct, id: string, props?: StackProps) {
    super(scope, id, props);

    // ---------- Data: everything staff edit, before publishing ----------
    const table = new dynamodb.TableV2(this, 'ContentTable', {
      partitionKey: { name: 'pk', type: dynamodb.AttributeType.STRING },
      sortKey: { name: 'sk', type: dynamodb.AttributeType.STRING },
      billing: dynamodb.Billing.onDemand(),
      pointInTimeRecoverySpecification: { pointInTimeRecoveryEnabled: true },
      deletionProtection: true,
      removalPolicy: RemovalPolicy.RETAIN,
    });

    // ---------- Admin panel hosting ----------
    const adminBucket = new s3.Bucket(this, 'AdminSiteBucket', {
      blockPublicAccess: s3.BlockPublicAccess.BLOCK_ALL,
      enforceSSL: true,
      removalPolicy: RemovalPolicy.DESTROY,
      autoDeleteObjects: true,
    });
    const adminDistribution = new cloudfront.Distribution(this, 'AdminDistribution', {
      comment: 'Hiru Calendar admin panel',
      defaultRootObject: 'index.html',
      defaultBehavior: {
        origin: origins.S3BucketOrigin.withOriginAccessControl(adminBucket),
        viewerProtocolPolicy: cloudfront.ViewerProtocolPolicy.REDIRECT_TO_HTTPS,
        responseHeadersPolicy: cloudfront.ResponseHeadersPolicy.SECURITY_HEADERS,
      },
      // Single-page app: unknown paths load index.html.
      errorResponses: [403, 404].map((httpStatus) => ({
        httpStatus,
        responseHttpStatus: 200,
        responsePagePath: '/index.html',
        ttl: Duration.seconds(0),
      })),
      priceClass: cloudfront.PriceClass.PRICE_CLASS_200,
    });
    const adminUrl = `https://${adminDistribution.distributionDomainName}`;
    const adminOrigins = [adminUrl, ADMIN_DEV_ORIGIN];

    // ---------- Published content, read by the phones ----------
    const contentBucket = new s3.Bucket(this, 'ContentBucket', {
      blockPublicAccess: s3.BlockPublicAccess.BLOCK_ALL,
      enforceSSL: true,
      versioned: true, // every published file can be rolled back
      removalPolicy: RemovalPolicy.RETAIN,
      lifecycleRules: [{ noncurrentVersionExpiration: Duration.days(90) }],
      // The admin panel uploads event images and logos straight to media/.
      cors: [
        {
          allowedMethods: [s3.HttpMethods.POST],
          allowedOrigins: adminOrigins,
          allowedHeaders: ['*'],
          maxAge: 3000,
        },
      ],
    });

    // Files are fetched as path?v=<version>, so the version must be part of the cache key.
    const contentCachePolicy = new cloudfront.CachePolicy(this, 'ContentCachePolicy', {
      comment: 'Hiru Calendar content: cache by ?v=',
      queryStringBehavior: cloudfront.CacheQueryStringBehavior.allowList('v'),
      defaultTtl: Duration.minutes(5),
      minTtl: Duration.seconds(0),
      maxTtl: Duration.days(365),
      enableAcceptEncodingGzip: true,
      enableAcceptEncodingBrotli: true,
    });
    const contentDistribution = new cloudfront.Distribution(this, 'ContentDistribution', {
      comment: 'Hiru Calendar content CDN',
      defaultBehavior: {
        origin: origins.S3BucketOrigin.withOriginAccessControl(contentBucket),
        viewerProtocolPolicy: cloudfront.ViewerProtocolPolicy.REDIRECT_TO_HTTPS,
        cachePolicy: contentCachePolicy,
        // The app runs at https://localhost (Android) and capacitor://localhost (iOS).
        responseHeadersPolicy: cloudfront.ResponseHeadersPolicy.CORS_ALLOW_ALL_ORIGINS,
        compress: true,
      },
      priceClass: cloudfront.PriceClass.PRICE_CLASS_200,
    });
    const contentUrl = `https://${contentDistribution.distributionDomainName}`;

    // ---------- Staff sign-in ----------
    const userPool = new cognito.UserPool(this, 'StaffUserPool', {
      userPoolName: 'hiru-calendar-staff',
      selfSignUpEnabled: false, // only an administrator can add staff
      signInAliases: { email: true },
      autoVerify: { email: true },
      passwordPolicy: {
        minLength: 10,
        requireDigits: true,
        requireLowercase: true,
        requireUppercase: true,
        requireSymbols: false,
      },
      mfa: cognito.Mfa.OPTIONAL,
      mfaSecondFactor: { sms: false, otp: true },
      accountRecovery: cognito.AccountRecovery.EMAIL_ONLY,
      userInvitation: {
        emailSubject: 'Your Hiru Calendar admin account',
        emailBody:
          'Hello,<br><br>An account was created for you on the Hiru Calendar admin panel.<br>' +
          `Address: ${adminUrl}<br>Email: {username}<br>Temporary password: {####}<br><br>` +
          'You will choose your own password when you first sign in.',
      },
      removalPolicy: RemovalPolicy.RETAIN,
    });
    const userPoolClient = userPool.addClient('AdminPanelClient', {
      generateSecret: false,
      authFlows: { userSrp: true },
      preventUserExistenceErrors: true,
      accessTokenValidity: Duration.hours(1),
      idTokenValidity: Duration.hours(1),
      refreshTokenValidity: Duration.days(7),
    });
    new cognito.CfnUserPoolGroup(this, 'EditorsGroup', {
      userPoolId: userPool.userPoolId,
      groupName: 'editors',
      description: 'Can edit content. Cannot publish.',
    });
    new cognito.CfnUserPoolGroup(this, 'PublishersGroup', {
      userPoolId: userPool.userPoolId,
      groupName: 'publishers',
      description: 'Can edit and publish content to the app.',
    });

    // ---------- Push notifications ----------
    // Phones that registered for push. Separate from content so Publish never scans it.
    const devicesTable = new dynamodb.TableV2(this, 'DevicesTable', {
      partitionKey: { name: 'id', type: dynamodb.AttributeType.STRING },
      billing: dynamodb.Billing.onDemand(),
      timeToLiveAttribute: 'expiresAt',
      removalPolicy: RemovalPolicy.RETAIN,
    });
    // One topic per subject; the language is a message attribute matched by each subscription's filter.
    const topics = Object.fromEntries(
      PUSH_TOPICS.map((name) => [
        name,
        new sns.Topic(this, `PushTopic-${name}`, { topicName: `hiru-calendar-${name}`, displayName: `Hiru Calendar ${name}` }),
      ]),
    );
    // EventBridge Scheduler calls the API function at the time of a scheduled push.
    const schedulerRole = new iam.Role(this, 'PushSchedulerRole', {
      assumedBy: new iam.ServicePrincipal('scheduler.amazonaws.com'),
    });

    // ---------- API ----------
    const apiFunction = new NodejsFunction(this, 'ApiFunction', {
      entry: path.join(import.meta.dirname, '../lambda/api/index.ts'),
      runtime: lambda.Runtime.NODEJS_24_X,
      architecture: lambda.Architecture.ARM_64,
      memorySize: 512,
      timeout: Duration.seconds(30),
      environment: {
        TABLE_NAME: table.tableName,
        CONTENT_BUCKET: contentBucket.bucketName,
        CONTENT_DISTRIBUTION_ID: contentDistribution.distributionId,
        CONTENT_BASE_URL: contentUrl,
        DEVICES_TABLE: devicesTable.tableName,
        PUSH_TOPIC_ARNS: JSON.stringify(Object.fromEntries(Object.entries(topics).map(([k, t]) => [k, t.topicArn]))),
        PUSH_CONFIG_PARAM,
        PUSH_SCHEDULER_ROLE_ARN: schedulerRole.roleArn,
      },
      bundling: {
        format: OutputFormat.ESM,
        minify: true,
        sourceMap: true,
        // ESM bundles need require() for a few AWS SDK internals.
        banner:
          "import { createRequire } from 'module'; const require = createRequire(import.meta.url);",
      },
      logGroup: new logs.LogGroup(this, 'ApiLogs', {
        retention: logs.RetentionDays.THREE_MONTHS,
        removalPolicy: RemovalPolicy.DESTROY,
      }),
    });
    table.grantReadWriteData(apiFunction);
    contentBucket.grantReadWrite(apiFunction);
    apiFunction.addToRolePolicy(
      new iam.PolicyStatement({
        actions: ['cloudfront:CreateInvalidation'],
        resources: [
          `arn:aws:cloudfront::${this.account}:distribution/${contentDistribution.distributionId}`,
        ],
      }),
    );

    devicesTable.grantReadWriteData(apiFunction);
    Object.values(topics).forEach((t) => t.grantPublish(apiFunction));
    apiFunction.grantInvoke(schedulerRole);
    apiFunction.addToRolePolicy(
      new iam.PolicyStatement({
        actions: [
          'sns:CreatePlatformEndpoint',
          'sns:GetEndpointAttributes',
          'sns:SetEndpointAttributes',
          'sns:DeleteEndpoint',
          'sns:Subscribe',
          'sns:Unsubscribe',
          'sns:SetSubscriptionAttributes',
        ],
        resources: [
          `arn:aws:sns:${this.region}:${this.account}:app/*`,
          `arn:aws:sns:${this.region}:${this.account}:endpoint/*`,
          `arn:aws:sns:${this.region}:${this.account}:hiru-calendar-*`,
        ],
      }),
    );
    apiFunction.addToRolePolicy(
      new iam.PolicyStatement({
        actions: ['ssm:GetParameter'],
        resources: [`arn:aws:ssm:${this.region}:${this.account}:parameter${PUSH_CONFIG_PARAM}`],
      }),
    );
    apiFunction.addToRolePolicy(
      new iam.PolicyStatement({
        actions: ['scheduler:CreateSchedule', 'scheduler:DeleteSchedule'],
        resources: [`arn:aws:scheduler:${this.region}:${this.account}:schedule/default/hiru-push-*`],
      }),
    );
    apiFunction.addToRolePolicy(
      new iam.PolicyStatement({ actions: ['iam:PassRole'], resources: [schedulerRole.roleArn] }),
    );

    const api = new apigw.HttpApi(this, 'AdminApi', {
      apiName: 'hiru-calendar-admin',
      corsPreflight: {
        // Admin panel, plus the mobile app's WebView origins (Android, iOS) for push registration.
        allowOrigins: [...adminOrigins, 'https://localhost', 'capacitor://localhost'],
        allowHeaders: ['authorization', 'content-type'],
        allowMethods: [apigw.CorsHttpMethod.ANY],
        maxAge: Duration.hours(1),
      },
    });
    const authorizer = new HttpJwtAuthorizer(
      'StaffAuthorizer',
      `https://cognito-idp.${this.region}.amazonaws.com/${userPool.userPoolId}`,
      { jwtAudience: [userPoolClient.userPoolClientId] },
    );
    const integration = new HttpLambdaIntegration('ApiIntegration', apiFunction);
    for (const method of [
      apigw.HttpMethod.GET,
      apigw.HttpMethod.PUT,
      apigw.HttpMethod.POST,
      apigw.HttpMethod.DELETE,
    ]) {
      api.addRoutes({ path: '/{proxy+}', methods: [method], integration, authorizer });
    }
    // Phones register for push without signing in. The more specific path wins over /{proxy+}.
    api.addRoutes({ path: '/devices', methods: [apigw.HttpMethod.POST], integration });
    const stage = api.defaultStage!.node.defaultChild as apigw.CfnStage;
    stage.defaultRouteSettings = { throttlingBurstLimit: 50, throttlingRateLimit: 20 };

    // ---------- Admin panel files + its runtime config ----------
    const adminDist = path.join(import.meta.dirname, '../../admin/dist');
    if (fs.existsSync(adminDist)) {
      new s3deploy.BucketDeployment(this, 'AdminSiteDeployment', {
        destinationBucket: adminBucket,
        distribution: adminDistribution,
        sources: [
          s3deploy.Source.asset(adminDist),
          s3deploy.Source.jsonData('config.json', {
            region: this.region,
            userPoolId: userPool.userPoolId,
            userPoolClientId: userPoolClient.userPoolClientId,
            apiUrl: api.apiEndpoint,
            contentUrl,
          }),
        ],
      });
    }

    // ---------- Outputs ----------
    new CfnOutput(this, 'AdminUrl', { value: adminUrl });
    new CfnOutput(this, 'ContentUrl', {
      value: contentUrl,
      description: 'Set as VITE_CONTENT_BASE_URL in app/.env.local',
    });
    new CfnOutput(this, 'ApiUrl', { value: api.apiEndpoint });
    new CfnOutput(this, 'UserPoolId', { value: userPool.userPoolId });
    new CfnOutput(this, 'UserPoolClientId', { value: userPoolClient.userPoolClientId });
    new CfnOutput(this, 'TableName', { value: table.tableName });
    new CfnOutput(this, 'ContentBucketName', { value: contentBucket.bucketName });
    new CfnOutput(this, 'DevicesTableName', { value: devicesTable.tableName });
  }
}
