import { CloudFormationClient, DescribeStacksCommand } from '@aws-sdk/client-cloudformation';

export const REGION = 'ap-south-1';
export const STACK_NAME = 'HiruCalendar';

/** Reads the deployed stack's outputs (table name, user pool id, …). */
export async function stackOutputs(): Promise<Record<string, string>> {
  const cf = new CloudFormationClient({ region: REGION });
  const res = await cf.send(new DescribeStacksCommand({ StackName: STACK_NAME }));
  const outputs = res.Stacks?.[0]?.Outputs ?? [];
  return Object.fromEntries(outputs.map((o) => [o.OutputKey!, o.OutputValue!]));
}
