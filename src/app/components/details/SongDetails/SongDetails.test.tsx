import { act, screen } from '@testing-library/react';
import { useState } from 'react';
import { expect, test, vi } from 'vitest';
import type { SongDetails as Details } from '@/logic/project/types';
import { renderInApp } from '@/test/renderInApp';
import { SongDetails } from './SongDetails';

function Typed({ onChange }: { onChange: (details: Details) => void }) {
  const [details, setDetails] = useState<Details>({ title: 'hunter' });
  return (
    <SongDetails
      details={details}
      onChange={(next) => {
        setDetails(next);
        onChange(next);
      }}
    />
  );
}

test('starts with the name of the file, and keeps every change', async () => {
  const onChange = vi.fn();
  const { user } = renderInApp(<Typed onChange={onChange} />);
  const title = screen.getByLabelText('Song name');
  expect(title).toHaveValue('hunter');
  await user.clear(title);
  await user.type(title, 'Northbound');
  await user.type(screen.getByLabelText('By'), 'Noor Haddad');
  await user.type(screen.getByLabelText('Link to the original'), 'https://example.org/northbound');
  expect(onChange).toHaveBeenLastCalledWith({
    title: 'Northbound',
    composer: 'Noor Haddad',
    link: 'https://example.org/northbound',
  });
});

test('says when the link isn’t a web address, once typing has finished, and leaves it out', async () => {
  const onChange = vi.fn();
  const { user } = renderInApp(<Typed onChange={onChange} />);
  const link = screen.getByLabelText('Link to the original');
  await user.type(link, 'not a link');
  expect(screen.queryByText('This doesn’t look like a web address.')).not.toBeInTheDocument();
  await user.tab();
  expect(link).toHaveAccessibleDescription('This doesn’t look like a web address.');
  expect(link).toHaveAttribute('aria-invalid', 'true');
  expect(onChange).toHaveBeenLastCalledWith({ title: 'hunter' });
  await user.clear(link);
  expect(screen.queryByText('This doesn’t look like a web address.')).not.toBeInTheDocument();
});

test('shows a name and composer filled in from the music, but keeps what was typed', async () => {
  let show!: (details: Details) => void;
  function Filled() {
    const [details, setDetails] = useState<Details>({ title: 'scan' });
    const [filledIn, setFilledIn] = useState({});
    show = (next) => {
      setDetails(next);
      setFilledIn({ composer: 1 });
    };
    return <SongDetails details={details} filledIn={filledIn} onChange={setDetails} />;
  }
  const { user } = renderInApp(<Filled />);
  await user.type(screen.getByLabelText('Song name'), ' of mine');
  act(() => show({ title: 'Sonatina in G', composer: 'Anton Diabelli' }));
  expect(screen.getByLabelText('Song name')).toHaveValue('scan of mine');
  expect(screen.getByLabelText('By')).toHaveValue('Anton Diabelli');
});

test('goes on in the same box when the music fills it in, so that typing right then isn’t lost', async () => {
  let fillIn!: () => void;
  const onChange = vi.fn();
  function Filled() {
    const [details, setDetails] = useState<Details>({ title: 'scan' });
    const [filledIn, setFilledIn] = useState({});
    fillIn = () => {
      setDetails({ title: 'Sonatina in G' });
      setFilledIn({ title: 1 });
    };
    return <SongDetails details={details} filledIn={filledIn} onChange={onChange} />;
  }
  const { user } = renderInApp(<Filled />);
  const title = screen.getByLabelText<HTMLInputElement>('Song name');
  // As the Tab key does: all of the words are selected, so that typing replaces them.
  act(() => title.select());
  act(() => title.focus());
  act(() => fillIn());
  expect(screen.getByLabelText('Song name')).toBe(title);
  expect(title).toHaveFocus();
  expect(title).toHaveValue('Sonatina in G');
  await user.keyboard('My sonatina');
  expect(title).toHaveValue('My sonatina');
  expect(onChange).toHaveBeenLastCalledWith({ title: 'My sonatina' });
});
