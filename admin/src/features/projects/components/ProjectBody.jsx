import { Button } from '../../../shared/ui/Button.jsx';
import { Card } from '../../../shared/ui/Card.jsx';
import { CatalogTabs } from './CatalogTabs.jsx';
import { ProductCard } from './ProductCard.jsx';
import { ProductsTable } from './ProductsTable.jsx';
import { ModelsPanel } from './ModelsPanel.jsx';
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
  query,
  chip,
  selected,
  selectedProductId,
  depth,
  products,
  notice,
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
  onQuery,
  onChip,
  onOpenProduct,
  onDepth,
  onSaveProduct,
  onCloseProduct,
  onModelsCount,
}) {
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
      {notice ? (
        <p className="text-sm text-muted" role="status">
          {notice}
        </p>
      ) : null}
      {mainTab === 'catalog' ? (
        <>
          <CatalogTabs counts={project.counts} section={section} onSelect={onSection} />
          {section === 'products' ? (
            <div className={selected ? 'grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_320px]' : ''}>
              <div>
                <ProductsTable
                  project={project}
                  products={products}
                  query={query}
                  chip={chip}
                  selectedId={selectedProductId}
                  onQuery={onQuery}
                  onChip={onChip}
                  onOpen={onOpenProduct}
                />
              </div>
              {selected ? (
                <ProductCard
                  product={selected}
                  depth={depth}
                  onDepth={onDepth}
                  onSave={onSaveProduct}
                  onClose={onCloseProduct}
                />
              ) : null}
            </div>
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
