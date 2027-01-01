import { expect, it } from 'vitest';
import { projectEntries } from './project-entries';

it('matches the correct localized heading even with icons and translated slugs', () => {
  const entries = projectEntries(`
    <h2>Tools</h2>
    <h3 id="dify-plugins"><a href="https://example.org/"><span><img alt="" src="/icon.svg">Dify plugins</span></a></h3>
    <p>Tools for <em>developers</em>.</p>
  `);
  expect(entries.get('https://example.org/')).toEqual({
    title: 'Dify plugins', anchor: 'dify-plugins', summary: 'Tools for developers.',
  });
});

it('fails on ambiguous project targets', () => {
  const heading = '<h3 id="a"><a href="https://example.org">A</a></h3>';
  expect(() => projectEntries(heading + heading)).toThrow(/unique project link/);
});
