import { measureOf } from '@claudiamatosa/fortissimo-core/score/edit';
import { BiggerScreenNotice } from '@/app/components/editor/BiggerScreenNotice/BiggerScreenNotice';
import { EditorWorkspace } from '@/app/components/editor/EditorWorkspace/EditorWorkspace';
import { SongShell } from '@/app/components/layout/SongShell/SongShell';
import { useT } from '@/i18n/useT';
import { useOpenProject } from '@/logic/project/projectStore';
import { SMALL_SCREEN, useMediaQuery } from '@/shared/hooks/useMediaQuery';
import { KeyMenu } from './components/page/KeyMenu/KeyMenu';
import { MeterMenu } from './components/page/MeterMenu/MeterMenu';

/** Writes a song from an empty page, or more of an imported one, whose measures and tempo stay as they came. */
export function ComposePage() {
  const t = useT();
  const { project, score, written } = useOpenProject();
  const isSmall = useMediaQuery(SMALL_SCREEN);
  const title = t('compose.title', { title: project.title });
  if (isSmall)
    return (
      <SongShell title={title} bare>
        <BiggerScreenNotice title={t('compose.small.title')} />
      </SongShell>
    );
  return (
    <EditorWorkspace
      composing
      title={title}
      label={t('mode.compose')}
      start={(editor) => (
        <>
          <KeyMenu measure={editor.item && measureOf(score, editor.item)} />
          {written && <MeterMenu />}
        </>
      )}
    />
  );
}
