/**
 * Creates an admin-panel account. Cognito emails the person a temporary password.
 *
 *   npm run create-user -- someone@hirutv.lk publishers
 *   npm run create-user -- someone@hirutv.lk editors
 *
 * editors:    can add and change content, cannot publish
 * publishers: can also publish to the app
 */
import {
  AdminAddUserToGroupCommand,
  AdminCreateUserCommand,
  CognitoIdentityProviderClient,
  UsernameExistsException,
} from '@aws-sdk/client-cognito-identity-provider';
import { REGION, stackOutputs } from './outputs';

const GROUPS = ['editors', 'publishers'];

async function main() {
  const [email, group] = process.argv.slice(2);
  if (!email || !/^[^@\s]+@[^@\s]+$/.test(email) || !GROUPS.includes(group)) {
    console.error('Usage: npm run create-user -- <email> <editors|publishers>');
    process.exit(1);
  }
  const { UserPoolId } = await stackOutputs();
  const cognito = new CognitoIdentityProviderClient({ region: REGION });

  try {
    await cognito.send(
      new AdminCreateUserCommand({
        UserPoolId,
        Username: email,
        UserAttributes: [
          { Name: 'email', Value: email },
          { Name: 'email_verified', Value: 'true' },
        ],
        DesiredDeliveryMediums: ['EMAIL'],
      }),
    );
    console.log(`Created ${email}. An email with a temporary password is on its way.`);
  } catch (err) {
    if (!(err instanceof UsernameExistsException)) throw err;
    console.log(`${email} already exists; adding to the group only.`);
  }

  await cognito.send(new AdminAddUserToGroupCommand({ UserPoolId, Username: email, GroupName: group }));
  console.log(`Added ${email} to ${group}.`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
