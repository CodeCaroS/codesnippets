import { createBdd, test as base } from 'playwright-bdd';
import { createApp } from '../../server/dist/api/server.js';
import { createDatabase } from '../../server/dist/infrastructure/database/database.js';
import { World, type Backend } from './world-core';

export { World };

export const test = base.extend<{ world: World }>({
  world: async ({}, use) => {
    const world = new World({ createApp, createDatabase } as unknown as Backend);
    await use(world);
    world.release();
    await world.stop();
  },
});

export const { Given, When, Then, After } = createBdd(test);
export { expect } from '@playwright/test';
