import { readdirSync, readFileSync } from 'node:fs';
import { AstBuilder, compile, GherkinClassicTokenMatcher, Parser } from '@cucumber/gherkin';
import { IdGenerator } from '@cucumber/messages';
import type { FullResult, Reporter, TestCase, TestResult } from '@playwright/test/reporter';

const folder = new URL('../../docs/spec/', import.meta.url);

/** Counts what the specification demands, independently of the test generator. */
const countCases = (): number => readdirSync(folder)
  .filter((name) => name.endsWith('.feature'))
  .map((name) => {
    const newId = IdGenerator.uuid();
    const document = new Parser(new AstBuilder(newId), new GherkinClassicTokenMatcher())
      .parse(readFileSync(new URL(name, folder), 'utf8'));
    return compile(document, name, newId).length;
  })
  .reduce((sum, count) => sum + count, 0);

/** Fails the run unless every scenario and example row was executed and passed on the first attempt. */
export default class ProofReporter implements Reporter {
  private readonly passed = new Set<string>();

  onTestEnd(test: TestCase, result: TestResult): void {
    if (result.status === 'passed' && result.retry === 0) this.passed.add(test.id);
  }

  async onEnd(result: FullResult): Promise<{ status: FullResult['status'] }> {
    const required = countCases();
    console.log(`\nSpecification: ${this.passed.size} of ${required} cases proven.`);
    const isPartial = process.env.SPEC_PARTIAL === 'true';
    return { status: this.passed.size === required || isPartial ? result.status : 'failed' };
  }
}
