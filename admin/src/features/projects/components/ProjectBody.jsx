import { useEffect, useState } from 'react';
import { Button } from '../../../shared/ui/Button.jsx';
import { Card } from '../../../shared/ui/Card.jsx';
import { FrameBody } from '../../../shared/ui/FrameBody.jsx';
import { Sheet } from '../../../shared/ui/Sheet.jsx';
import { CatalogTabs } from './CatalogTabs.jsx';
import { TypesPanel } from './TypesPanel.jsx';
import { ProductsSection } from './ProductsSection.jsx';
import { EnvironmentPanel } from './EnvironmentPanel.jsx';
import { ProjectHeader } from './ProjectHeader.jsx';
import { ProjectTabs } from './ProjectTabs.jsx';
import { DialoguePanel } from './dialogue/DialoguePanel.jsx';
import { JournalPanel } from './JournalPanel.jsx';
import { HubPanel } from './HubPanel.jsx';
import { DataPanel } from './DataPanel.jsx';
import { getUser } from '../../../shared/lib/session.js';
import { useChrome } from '../../../shared/chrome.js';

export function ProjectBody({
  loading,
  error,
  project,
  projects,
  renaming,
  renameValue,
  renameError,
  switcherOpen,
  switcherQuery,
  switcherRef,
  mainTab,
  section,
  actionError,
  loadingProject,
  exporting,
  onRetry,
  onOpenNew,
  onLoad,
  onExport,
  onToggleSwitcher,
  onSwitcherQuery,
  onSwitch,
  onRenameValue,
  onRenameSubmit,
  onRenameCancel,
  onRename,
  onDelete,
  onMainTab,
  onSection,
  onProductsCount,
  onTypesCount,
}) {
  const [catalogEpoch, setCatalogEpoch] = useState(0);
  const showHub = getUser()?.role === 'dev';
  const tab = (mainTab === 'hub' || mainTab === 'data') && !showHub ? 'catalog' : mainTab;
  const { setHidePageTitle, setFitViewport } = useChrome();
  const fillViewport = tab === 'hub';

  useEffect(() => {
    setHidePageTitle(true);
    setFitViewport(fillViewport);
    return () => {
      setHidePageTitle(false);
      setFitViewport(false);
    };
  }, [fillViewport, setFitViewport, setHidePageTitle]);
  if (loading) {
    return (
      <p className="text-sm text-muted" role="status">
        Loading…
      </p>
    );
  }

  if (error) {
    return (
      <div className="flex items-center justify-between gap-3 rounded-ctl bg-danger-soft px-3.5 py-3 text-danger" role="alert">
        <p>{error}</p>
        <Button kind="secondary" onClick={onRetry}>
          Try again
        </Button>
      </div>
    );
  }

  if (!project) {
    return (
      <Card as="section" className="p-7">
        <h2 className="m-0 font-display text-xl font-semibold">No projects yet</h2>
        {actionError ? (
          <p className="mt-3 text-danger" role="alert">{actionError}</p>
        ) : null}
        <div className="mt-3 flex flex-wrap gap-2">
          <Button onClick={onOpenNew}>
            + New project
          </Button>
          <Button kind="secondary" disabled={loadingProject} onClick={onLoad}>
            {loadingProject ? 'Loading…' : 'Load project'}
          </Button>
        </div>
      </Card>
    );
  }

  return (
    <div className={fillViewport ? 'flex min-h-0 flex-1 flex-col' : undefined}>
      {actionError ? (
        <div className="mb-3 rounded-ctl bg-danger-soft px-3.5 py-3 text-danger" role="alert">
          {actionError}
        </div>
      ) : null}
      <div className="relative z-20 shrink-0">
        <ProjectHeader
          project={project}
          projects={projects}
          renaming={renaming}
          renameValue={renameValue}
          renameError={renameError}
          switcherOpen={switcherOpen}
          switcherQuery={switcherQuery}
          switcherRef={switcherRef}
          loadingProject={loadingProject}
          exporting={exporting}
          onToggleSwitcher={onToggleSwitcher}
          onSwitcherQuery={onSwitcherQuery}
          onSwitch={onSwitch}
          onRenameValue={onRenameValue}
          onRenameSubmit={onRenameSubmit}
          onRenameCancel={onRenameCancel}
          onNew={onOpenNew}
          onLoad={onLoad}
          onExport={onExport}
          onRename={onRename}
          onDelete={onDelete}
        />
      </div>
      <FrameBody compact className={fillViewport ? 'min-h-0' : ''}>
        <div className="shrink-0">
          <ProjectTabs mainTab={tab} onSelect={onMainTab} showHub={showHub} />
        </div>
        <Sheet attached tabsInside={tab === 'catalog'} compact={fillViewport || tab === 'data'}>
          {tab === 'catalog' ? (
            <>
              <CatalogTabs counts={project.counts} section={section} onSelect={onSection} />
              <div hidden={section !== 'products'}>
                <ProductsSection
                  key={project.id}
                  projectId={project.id}
                  epoch={catalogEpoch}
                  onCount={onProductsCount}
                />
              </div>
              <div hidden={section !== 'types'}>
                <TypesPanel
                  key={project.id}
                  projectId={project.id}
                  onCount={onTypesCount}
                  onRenamed={() => setCatalogEpoch((value) => value + 1)}
                />
              </div>
              {section === 'environment' ? (
                <EnvironmentPanel key={project.id} projectId={project.id} />
              ) : null}
            </>
          ) : tab === 'dialogue' ? (
            <DialoguePanel key={project.id} projectId={project.id} />
          ) : tab === 'journal' ? (
            <JournalPanel key={project.id} projectId={project.id} />
          ) : tab === 'hub' ? (
            <HubPanel key={project.id} projectId={project.id} onOpenTab={onMainTab} />
          ) : tab === 'data' ? (
            <DataPanel
              key={project.id}
              projectId={project.id}
              onOpenTab={(nextTab, nextSection) => {
                onMainTab(nextTab);
                if (nextSection) onSection(nextSection);
              }}
            />
          ) : (
            <p className="mt-4 text-muted">Not built yet</p>
          )}
        </Sheet>
      </FrameBody>
    </div>
  );
}
