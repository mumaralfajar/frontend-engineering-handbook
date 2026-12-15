// File: src/components/booking-tabs.tsx
import { createContext, useContext, useId, useMemo, useState, type ReactNode } from 'react';

interface TabsContextValue {
  readonly baseId: string;
  readonly activeTab: string;
  readonly setActiveTab: (tabId: string) => void;
}

const TabsContext = createContext<TabsContextValue | null>(null);

function useTabsContext(): TabsContextValue {
  const ctx = useContext(TabsContext);
  if (ctx === null) {
    throw new Error('Subkomponen BookingTabs wajib berada di dalam <BookingTabs>.');
  }
  return ctx;
}

function BookingTabsRoot({
  defaultTab,
  children,
}: {
  readonly defaultTab: string;
  readonly children: ReactNode;
}) {
  const [activeTab, setActiveTab] = useState(defaultTab);
  const baseId = useId();
  const ctxValue = useMemo(() => ({ baseId, activeTab, setActiveTab }), [baseId, activeTab]);

  return <TabsContext value={ctxValue}>{children}</TabsContext>;
}

function TabList({ label, children }: { readonly label: string; readonly children: ReactNode }) {
  return (
    <div className="tab-list" role="tablist" aria-label={label}>
      {children}
    </div>
  );
}

function TabTrigger({ value, children }: { readonly value: string; readonly children: ReactNode }) {
  const { baseId, activeTab, setActiveTab } = useTabsContext();
  const isSelected = activeTab === value;

  return (
    <button
      type="button"
      role="tab"
      className="tab-btn"
      id={`${baseId}-tab-${value}`}
      aria-selected={isSelected}
      aria-controls={`${baseId}-panel-${value}`}
      onClick={() => setActiveTab(value)}
    >
      {children}
    </button>
  );
}

function TabPanel({ value, children }: { readonly value: string; readonly children: ReactNode }) {
  const { baseId, activeTab } = useTabsContext();
  if (activeTab !== value) return null;

  return (
    <div role="tabpanel" id={`${baseId}-panel-${value}`} aria-labelledby={`${baseId}-tab-${value}`}>
      {children}
    </div>
  );
}

export const BookingTabs = Object.assign(BookingTabsRoot, {
  List: TabList,
  Trigger: TabTrigger,
  Panel: TabPanel,
});
