import { readdirSync, readFileSync } from 'node:fs';
import { CucumberExpression, ParameterTypeRegistry } from '@cucumber/cucumber-expressions';
import { AstBuilder, compile, GherkinClassicTokenMatcher, Parser } from '@cucumber/gherkin';
import { IdGenerator, type PickleTable } from '@cucumber/messages';
import { describe, expect, it } from 'vitest';
import { createApp } from '../server/src/api/server.js';
import { createDatabase } from '../server/src/infrastructure/database/database.js';
import { registerApiSteps } from './support/api-steps';
import { World } from './support/world-core';

// Runs every specification case that needs only API steps against the server sources. This makes the
// specification part of the fast test run and lets mutation testing judge it.
const folder = new URL('../docs/spec/', import.meta.url);
const registry = new ParameterTypeRegistry();
const definitions: Array<{ expression: CucumberExpression; body: (fixtures: { world: World }, ...args: unknown[]) => unknown }> = [];
const register = (pattern: string, body: (typeof definitions)[number]['body']) => {
  definitions.push({ expression: new CucumberExpression(pattern, registry), body });
};
registerApiSteps({ Given: register, When: register, Then: register, expect });

const find = (text: string) => {
  for (const { expression, body } of definitions) {
    const match = expression.match(text);
    if (match) return { body, values: match.map((argument) => argument.getValue(null)) };
  }
  return undefined;
};

const toTable = ({ rows }: PickleTable) => {
  const cells = rows.map((row) => row.cells.map((cell) => cell.value));
  const [header = [], ...body] = cells;
  return {
    rowsHash: () => Object.fromEntries(cells),
    hashes: () => body.map((row) => Object.fromEntries(header.map((name, index) => [name, row[index] ?? '']))),
  };
};

const cases = readdirSync(folder).filter((name) => name.endsWith('.feature')).flatMap((name) => {
  const newId = IdGenerator.uuid();
  const document = new Parser(new AstBuilder(newId), new GherkinClassicTokenMatcher()).parse(readFileSync(new URL(name, folder), 'utf8'));
  return compile(document, name, newId).map((pickle, index) => ({ title: `${name} ${index + 1}: ${pickle.name}`, steps: pickle.steps }));
});
const apiCases = cases.filter(({ steps }) => steps.every((step) => find(step.text)));

describe('API specification', () => {
  it('covers a substantial part of the specification', () => {
    expect(apiCases.length).toBeGreaterThan(150);
  });

  it.each(apiCases)('$title', async ({ steps }) => {
    const world = new World({ createApp, createDatabase });
    try {
      for (const step of steps) {
        const definition = find(step.text);
        const argument = step.argument?.docString?.content ?? (step.argument?.dataTable && toTable(step.argument.dataTable));
        await definition?.body({ world }, ...definition.values, ...(argument === undefined ? [] : [argument]));
      }
    } finally {
      await world.stop();
    }
  });
});
