import { expect, test } from 'vitest';
import { shownHelp } from './shownHelp';

test('numbers only the notes off their usual string unless asked otherwise, and never writes strings or note names', () => {
  expect(shownHelp()).toEqual({ fingers: 'unusual', strings: false });
  expect(shownHelp({ fingers: true })).toEqual({ fingers: true, strings: false });
  expect(shownHelp({ fingers: false })).toEqual({ fingers: false, strings: false });
});
