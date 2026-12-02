import { registerApiSteps } from '../support/api-steps';
import { expect, Given, Then, When } from '../support/world';

registerApiSteps({ Given, When, Then, expect } as unknown as Parameters<typeof registerApiSteps>[0]);
