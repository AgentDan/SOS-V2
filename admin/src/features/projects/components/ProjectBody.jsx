import { useState } from 'react';
import { Button } from '../../../shared/ui/Button.jsx';
import { Card } from '../../../shared/ui/Card.jsx';
import { CatalogTabs } from './CatalogTabs.jsx';
import { ModelsPanel } from './ModelsPanel.jsx';
import { TypesPanel } from './TypesPanel.jsx';
import { ProductsSection } from './ProductsSection.jsx';
import { ProjectHeader } from './ProjectHeader.jsx';
import { ProjectTabs } from './ProjectTabs.jsx';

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
  onRetry,
  onOpenNew,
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
  onModelsCount,
  onProductsCount,
  onTypesCount,
}) {
  const [catalogEpoch, setCatalogEpoch] = useState(0);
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
        <Button className="mt-3" onClick={onOpenNew}>
          + New project
        </Button>
      </Card>
    );
  }

  return (
    <>
      <div ref={switcherRef}>
        <ProjectHeader
          project={project}
          projects={projects}
          renaming={renaming}
          renameValue={renameValue}
          renameError={renameError}
          switcherOpen={switcherOpen}
          switcherQuery={switcherQuery}
          onToggleSwitcher={onToggleSwitcher}
          onSwitcherQuery={onSwitcherQuery}
          onSwitch={onSwitch}
          onRenameValue={onRenameValue}
          onRenameSubmit={onRenameSubmit}
          onRenameCancel={onRenameCancel}
          onNew={onOpenNew}
          onRename={onRename}
          onDelete={onDelete}
        />
      </div>
      <ProjectTabs mainTab={mainTab} onSelect={onMainTab} />
      {mainTab === 'catalog' ? (
        <>
          <CatalogTabs counts={project.counts} section={section} onSelect={onSection} />
          {section === 'products' || section === 'types' ? (
            <>
              <div hidden={section !== 'products'}>
                <ProductsSection
                  key={project.id}
                  projectId={project.id}
                  epoch={catalogEpoch}
                  onCount={onProductsCount}
                  onModelsCount={onModelsCount}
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
            </>
          ) : section === 'models' ? (
            <ModelsPanel projectId={project.id} onCount={onModelsCount} />
          ) : (
            <p className="mt-4 text-muted">Not built yet</p>
          )}
        </>
      ) : (
        <p className="mt-4 text-muted">Not built yet</p>
      )}
    </>
  );
}
