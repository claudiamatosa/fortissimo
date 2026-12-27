import type { ReactNode } from 'react';
import { LengthTools } from '@/app/components/editor/LengthTools/LengthTools';
import { MeasureTools } from '@/app/components/editor/MeasureTools/MeasureTools';
import { NoteTools } from '@/app/components/editor/NoteTools/NoteTools';
import { SignTools } from '@/app/components/editor/SignTools/SignTools';
import { SymbolTools } from '@/app/components/editor/SymbolTools/SymbolTools';
import type { PanelState } from '@/app/components/editor/usePanels';
import type { ScoreEditor } from '@/app/components/editor/useScoreEditor';
import { Choice } from '@/design-system/components/forms/Choice/Choice';
import { SwitchList } from '@/design-system/components/forms/SwitchList/SwitchList';
import { SidePanel } from '@/design-system/components/navigation/SidePanel/SidePanel';
import shared from '@/design-system/shared.module.css';
import { useT } from '@/i18n/useT';
import { useOpenProject, useProjectStore } from '@/logic/project/projectStore';
import { cx } from '@/shared/text/cx';
import styles from './AddPanel.module.css';

/** Everything that can be written: what pressing the score does, then lengths and symbols for what is selected. */
export function AddPanel({ editor, panel, heading }: { editor: ScoreEditor; panel?: PanelState; heading?: ReactNode }) {
  const t = useT();
  const { changeSettings } = useProjectStore();
  const { hearNotes = true } = useOpenProject().project.settings;
  return (
    <SidePanel
      side="left"
      title={t('add.title')}
      heading={heading}
      collapse={t('add.collapse')}
      expand={t('add.expand')}
      data-walkthrough="add-panel"
      {...panel}
    >
      <Choice
        className={styles.mode}
        surface="dark"
        label={t('edit.mode')}
        options={[
          { value: 'select', label: t('edit.select') },
          { value: 'note', label: t('edit.note') },
          { value: 'rest', label: t('edit.rest') },
        ]}
        value={editor.draft?.kind ?? 'select'}
        onChange={(mode) => (mode === 'select' ? editor.stopAdding() : editor.startAdding(mode))}
      />
      <div className={cx(shared.toolGroups, styles.tools)}>
        {editor.draft && <NoteTools editor={editor} />}
        <LengthTools editor={editor} />
        {editor.canChangeMeasures && <MeasureTools editor={editor} />}
        <SymbolTools editor={editor} />
        <SignTools editor={editor} />
      </div>
      <SwitchList
        surface="dark"
        switches={[{ name: t('notes.hear'), on: hearNotes, onChange: (on) => changeSettings({ hearNotes: on }) }]}
      />
    </SidePanel>
  );
}
