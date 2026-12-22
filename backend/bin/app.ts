#!/usr/bin/env node
import { App, Tags } from 'aws-cdk-lib';
import { HiruCalendarStack } from '../lib/hiru-calendar-stack';

const app = new App();

const stack = new HiruCalendarStack(app, 'HiruCalendar', {
  env: {
    account: process.env.CDK_DEFAULT_ACCOUNT,
    region: 'ap-south-1', // Mumbai, the closest AWS region to Sri Lanka
  },
  description: 'Hiru Calendar: content database, admin panel, API and content CDN',
});

Tags.of(stack).add('Project', 'HiruCalendar');
