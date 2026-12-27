import type { Meta, StoryObj } from '@storybook/react-vite';
import { useEffect } from 'react';
import { makeScoresHere, makeScoresOn } from '@/logic/server/setting';
import { ServerSetting } from './ServerSetting';

export default { title: 'App/Settings/ServerSetting', parameters: { width: 444 } } satisfies Meta;

export const Device: StoryObj = { render: () => <ServerSetting /> };

function WithServer() {
  // The setting is kept for the whole site, so it goes back when the story closes.
  useEffect(() => makeScoresHere, []);
  return <ServerSetting />;
}
export const Connected: StoryObj = {
  beforeEach: () => makeScoresOn({ address: 'https://scores.example.org', key: 'example-key' }),
  render: () => <WithServer />,
};
