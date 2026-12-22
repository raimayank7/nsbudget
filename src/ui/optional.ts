/* Optional features (owner 22 Dec 2026): extra tools someone can turn on in Settings › Optional features. A tool that is on
   shows under More › My tools, can show a card on Home when it has something to show, and its own links in other screens.
   Turning one off only hides it: nothing it saved is removed. Which tools are on is part of the budget (settings.tools), so it
   travels with backups and to the Companion. */
import { NotebookPen, type LucideIcon } from 'lucide-react';
import type { SettingsFields } from '../core/model';

export type OptionalTool = { id: string; name: string; line: string; about: string[]; Icon: LucideIcon; to: string; colour: string };

export const OPTIONAL: OptionalTool[] = [
  {
    id: 'notes', name: 'Notes', line: 'Notes, checklists and reminders', Icon: NotebookPen, to: '/notes', colour: 'c3',
    about: [
      'Write notes and checklists, such as things to pay this month or what to ask the bank.',
      'Pin a note to keep it on Home, and add a reminder date.',
      'Add a note to any entry or account.',
    ],
  },
];

export const toolOn = (s: Pick<SettingsFields, 'tools'>, id: string): boolean => !!s.tools?.includes(id);
export const toolsOn = (s: Pick<SettingsFields, 'tools'>): OptionalTool[] => OPTIONAL.filter((t) => toolOn(s, t.id));
