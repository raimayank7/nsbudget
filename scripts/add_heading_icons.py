"""Put one icon in front of the text of each card heading (11 Dec 2026, owner: "allot icon everywhere possible").
Run once from the project folder: python -X utf8 scripts/add_heading_icons.py
Each needle is the exact start of a heading; the icon goes right after the opening tag.
Headings that show something of their own (amounts, dates, goal names, the helper) are left out."""
import re, sys
from pathlib import Path

M = [  # file, needle (opening tag + start of text), lucide icon
 ('src/companion/CompanionPage.tsx', '<h2>Now use this code', 'Monitor'),
 ('src/companion/CompanionPage.tsx', '<h2>Do both screens', 'ShieldCheck'),
 ('src/companion/CompanionPage.tsx', '<h2 id="trusted">', 'Laptop'),
 ('src/main.tsx', '<h2>How to install', 'Download'),
 ('src/ui/Accounts.tsx', '<h2 id="a-entries">', 'List'),
 ('src/ui/Accounts.tsx', '<h2 id="a-values">', 'TrendingUp'),
 ('src/ui/Ahead.tsx', '<h2 id="h-ahead">', 'CalendarRange'),
 ('src/ui/AheadPage.tsx', '<h2 id="h-flow">', 'TrendingUp'),
 ('src/ui/AheadPage.tsx', '<h2 id="h-odd">', 'Eye'),
 ('src/ui/AheadPage.tsx', '<h2 id="h-fund">', 'LifeBuoy'),
 ('src/ui/AheadPage.tsx', '<h2 id="h-whatif">', 'Lightbulb'),
 ('src/ui/Auto.tsx', '<h2 id="h-auto">', 'Bell'),
 ('src/ui/Auto.tsx', '<h2 id="au-h">', 'Repeat'),
 ('src/ui/Auto.tsx', '<h2 id="au-l1">', 'Repeat'),
 ('src/ui/Auto.tsx', '<h2 id="au-l2">', 'BellRing'),
 ('src/ui/Backup.tsx', '<h2 id="b1">', 'Save'),
 ('src/ui/Backup.tsx', '<h2 id="b2">', 'FolderSync'),
 ('src/ui/Backup.tsx', '<h2 id="b3">', 'ArchiveRestore'),
 ('src/ui/Backup.tsx', '<h2 id="b4">', 'Undo2'),
 ('src/ui/Backup.tsx', '<h2 id="b5">', 'KeyRound'),
 ('src/ui/Bills.tsx', '<h2 id="l1">', 'CircleAlert'),
 ('src/ui/Bills.tsx', '<h2 id="l2">', 'CalendarClock'),
 ('src/ui/Bills.tsx', '<h2 id="l4">', 'CalendarPlus'),
 ('src/ui/Debts.tsx', '<h2 id="d-add">', 'UserPlus'),
 ('src/ui/Debts.tsx', '<h2 id="t-rows">', 'History'),
 ('src/ui/Debts.tsx', '<h2 id="d-settle">', 'Handshake'),
 ('src/ui/Device.tsx', '<h2 id="s9">', 'Smartphone'),
 ('src/ui/Device.tsx', '<h2 id="s6">', 'Palette'),
 ('src/ui/Device.tsx', '<h2 id="helper-h">', 'Smile'),
 ('src/ui/Device.tsx', '<h2 id="s7">', 'Hand'),
 ('src/ui/Device.tsx', '<h2 id="keys">', 'Keyboard'),
 ('src/ui/FirstSteps.tsx', '<h2 id="h-first">', 'Footprints'),
 ('src/ui/HelperPage.tsx', '<h2 id="h-chat">', 'MessageCircle'),
 ('src/ui/HelperPage.tsx', '<h2 id="h-ask">', 'CircleHelp'),
 ('src/ui/HelperPage.tsx', '<h2 id="h-month">', 'CalendarDays'),
 ('src/ui/HelperPage.tsx', '<h2 id="h-more">', 'Sparkles'),
 ('src/ui/Holdings.tsx', '<h2 id="a-items">', 'ChartPie'),
 ('src/ui/Home.tsx', '<h2 id="h-soon">', 'CalendarClock'),
 ('src/ui/Home.tsx', '<h2 id="h-near">', 'Gauge'),
 ('src/ui/Home.tsx', '<h2 id="h-goals">', 'Target'),
 ('src/ui/Home.tsx', '<h2 id="h-last">', 'List'),
 ('src/ui/Home.tsx', '<h2 id="h-ready">', 'Wallet'),
 ('src/ui/Home.tsx', '<h2 id="h-todo">', 'TriangleAlert'),
 ('src/ui/Import.tsx', '<h2 id="imp-1">', 'FileUp'),
 ('src/ui/ImportSheet.tsx', '<h2 id="sh-1">', 'FileSpreadsheet'),
 ('src/ui/ImportSheet.tsx', '<h2 id="sh-cols">', 'Columns3'),
 ('src/ui/ImportSheet.tsx', '<h2 id="sh-names">', 'Tags'),
 ('src/ui/ImportSheet.tsx', '<h2 id="sh-lines">', 'Rows3'),
 ('src/ui/Keep.tsx', '<h2 id="kp-d">', 'FileText'),
 ('src/ui/Keep.tsx', '<h2 id="kp-r">', 'Scale'),
 ('src/ui/Keep.tsx', '<h2 id="kp-g">', 'Coins'),
 ('src/ui/Letter.tsx', '<h2 id="h-price">', 'TrendingUp'),
 ('src/ui/Lists.tsx', '<h2 id="own">', 'CirclePlus'),
 ('src/ui/Names.tsx', '<h2 id="n-form">', 'UserPen'),
 ('src/ui/Offers.tsx', '<h2 id="from-us">', 'BadgeCheck'),
 ('src/ui/Offers.tsx', '<h2 id="ow-p">', 'Gift'),
 ('src/ui/Offers.tsx', '<h2 id="ow-u">', 'BadgeCheck'),
 ('src/ui/Offers.tsx', '<h2>Want your business', 'Megaphone'),
 ('src/ui/Pay.tsx', '<h2 id="pay-h">', 'Landmark'),
 ('src/ui/Payoff.tsx', '<h2 id="po-h">', 'TrendingDown'),
 ('src/ui/Planning.tsx', '<h2 id="h-fc">', 'CalendarCheck'),
 ('src/ui/Planning.tsx', '<h2 id="h-trip">', 'Plane'),
 ('src/ui/Planning.tsx', '<h2 id="h-ch">', 'Trophy'),
 ('src/ui/Planning.tsx', '<h2 id="pl-t">', 'Plane'),
 ('src/ui/Planning.tsx', '<h2 id="pl-c">', 'Trophy'),
 ('src/ui/Planning.tsx', '<h2 id="pl-x">', 'Receipt'),
 ('src/ui/Plans.tsx', '<h2>Changes to this budget', 'History'),
 ('src/ui/Plans.tsx', '<h2>Spending envelopes', 'Mail'),
 ('src/ui/Reports.tsx', '<h2 id="trend">', 'ChartColumn'),
 ('src/ui/Reports.tsx', '<h2 id="h-spent">', 'ChartPie'),
 ('src/ui/Reports.tsx', '<h2 id="r-months">', 'ChartColumn'),
 ('src/ui/Reports.tsx', '<h2 id="r-net">', 'Scale'),
 ('src/ui/Reports.tsx', '<h2 id="r-heat">', 'Grid3x3'),
 ('src/ui/Settings.tsx', '<h2 id="s1">', 'Wallet'),
 ('src/ui/Settings.tsx', '<h2 id="s10">', 'Fingerprint'),
 ('src/ui/Settings.tsx', '<h2 id="s8">', 'CalendarDays'),
 ('src/ui/Settings.tsx', '<h2 id="s2">', 'Lock'),
 ('src/ui/Settings.tsx', '<h2 id="s3">', 'HardDrive'),
 ('src/ui/Settings.tsx', '<h2 id="s4">', 'Calculator'),
 ('src/ui/Settings.tsx', '<h2 id="s5">', 'Info'),
 ('src/ui/Settings.tsx', '<h2 id="s11">', 'Bug'),
 ('src/ui/Settings.tsx', '<h2 id="s12">', 'BellRing'),
 ('src/ui/Streak.tsx', '<h2 id="st-w">', 'Shirt'),
 ('src/ui/Streak.tsx', '<h2 id="st-c">', 'CalendarDays'),
 ('src/ui/Streak.tsx', '<h2 id="st-b">', 'Award'),
 ('src/ui/Subs.tsx', '<h2 id="subs-h">', 'Repeat'),
 ('src/ui/Summary.tsx', '<h2 id="letter-h">', 'Mail'),
 ('src/ui/Summary.tsx', '<h2 id="sum-cat">', 'ChartPie'),
 ('src/ui/Summary.tsx', '<h2 id="sum-bud">', 'Gauge'),
 ('src/ui/Summary.tsx', '<h2 id="sum-big">', 'ArrowUpRight'),
 ('src/ui/Summary.tsx', '<h2 id="yr-m">', 'ChartColumn'),
 ('src/ui/Summary.tsx', '<h2 id="yr-c">', 'ChartPie'),
 ('src/ui/Summary.tsx', '<h2 id="rc-h">', 'GraduationCap'),
 ('src/ui/TaxYear.tsx', '<h2 id="ty-in">', 'ArrowDownLeft'),
 ('src/ui/TaxYear.tsx', '<h2 id="ty-tax">', 'Receipt'),
 ('src/ui/TaxYear.tsx', '<h2 id="ty-ded">', 'PiggyBank'),
 ('src/ui/TaxYear.tsx', '<h2 id="ty-16">', 'FileCheck'),
]

def tag_of(needle):  # the opening tag part of the needle
    return needle[:needle.index('>') + 1]

files = {}
for f, needle, icon in M:
    files.setdefault(f, []).append((needle, icon))
total = 0
for f, items in files.items():
    p = Path(f); s = open(p, encoding='utf-8', newline='').read()
    if 'className="hi"' in s and '--again' not in sys.argv:
        print('already done:', f); continue
    used = set()
    for needle, icon in items:
        n = s.count(needle)
        if n == 0: sys.exit(f'NOT FOUND {f}: {needle}')
        t = tag_of(needle)
        s = s.replace(needle, t + f'<{icon} className="hi" aria-hidden="true" />' + needle[len(t):])
        used.add(icon); total += n
    m = re.search(r"import \{([^}]*)\} from 'lucide-react';", s)
    if m:
        have = [x.strip() for x in m.group(1).split(',') if x.strip()]
        new = sorted(set(have) | used)
        s = s[:m.start()] + "import { " + ', '.join(new) + " } from 'lucide-react';" + s[m.end():]
    else:
        first = s.index('import ')
        s = s[:first] + "import { " + ', '.join(sorted(used)) + " } from 'lucide-react';\n" + s[first:]
    open(p, 'w', encoding='utf-8', newline='').write(s)
print('icons added:', total)
