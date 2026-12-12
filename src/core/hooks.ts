/* Parts only NSBudget has (the Companion leaves them out): NSBudget's start file fills these in, shared screens show a part only when it is here. */
export type Ocr = { readPhoto(photo: Blob, progress: (p: number) => void): Promise<string> };
/* backedUp: whether a backup was ever saved on this device (NSBudget only; the Companion has no backups of its own) */
/* sendOut: the weekly card that asks to send a copy out (phones only, NSBudget only). send() opens the share sheet and returns what
   to say, or '' when nothing went out. later(days) puts the card off. */
export type SendOut = { due(): Promise<boolean>; send(): Promise<string>; later(days: number): void };
export const hooks: { ocr?: () => Promise<Ocr>; openBackup?: File; backedUp?: () => Promise<boolean>; sendOut?: SendOut } = {};
