import { BiggerScreenNotice } from '@/app/components/editor/BiggerScreenNotice/BiggerScreenNotice';
import { EditorWorkspace } from '@/app/components/editor/EditorWorkspace/EditorWorkspace';
import { SongShell } from '@/app/components/layout/SongShell/SongShell';
import { useT } from '@/i18n/useT';
import { useOpenProject } from '@/logic/project/projectStore';
import { SMALL_SCREEN, useMediaQuery } from '@/shared/hooks/useMediaQuery';

export function EditPage() {
  const t = useT();
  const { project } = useOpenProject();
  const isSmall = useMediaQuery(SMALL_SCREEN);
  const title = t('edit.title', { title: project.title });
  if (!isSmall) return <EditorWorkspace title={title} label={t('mode.arrange')} />;
  return (
    <SongShell title={title} bare>
      <BiggerScreenNotice />
    </SongShell>
  );
}
