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

    const api = new apigw.HttpApi(this, 'AdminApi', {
      apiName: 'hiru-calendar-admin',
      corsPreflight: {
        allowOrigins: adminOrigins,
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
  }
}
