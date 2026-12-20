import type { Meta, StoryObj } from '@storybook/react-vite';
import { type BarWords, MusicBar } from './MusicBar';

export default { title: 'Practice/Score/MusicBar', parameters: { width: 760 } } satisfies Meta;

const words: BarWords = {
  measure: 0,
  heading: 'Bar 1',
  start: ['Start repeat'],
  end: [],
  lines: [
    {
      violin: 1,
      name: 'Violin 1',
      items: [
        { start: 0, end: 960, isNote: true, label: 'F♯5, crotchet, first finger on the E string, beat 1' },
        { start: 960, end: 1920, isNote: true, label: 'F♯5, crotchet, first finger on the E string, beat 2' },
        { start: 1920, end: 2880, isNote: true, label: 'G5, crotchet, second finger on the E string, beat 3' },
        { start: 2880, end: 3840, isNote: true, label: 'A5, crotchet, third finger on the E string, beat 4' },
      ],
    },
  ],
};

export const Default: StoryObj = { render: () => <MusicBar words={words} named={false} onChoose={() => {}} /> };

/** With the second note sounding. */
export const Sounding: StoryObj = {
  render: () => <MusicBar words={words} position={960} named={false} onChoose={() => {}} />,
};
