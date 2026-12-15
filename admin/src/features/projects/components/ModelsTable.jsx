import { useEffect, useRef, useState } from 'react';
import { Button } from '../../../shared/ui/Button.jsx';
import { Menu, MenuItem } from '../../../shared/ui/Menu.jsx';
import { Table, Td, Th } from '../../../shared/ui/Table.jsx';
import { formatFileSize, formatModelDate, formatSizeMm } from '../model/models.js';

export function ModelsTable({ models, onDownload, onReplace, onRename, onDelete }) {
  const [openId, setOpenId] = useState(null);
  const menuRef = useRef(null);

  useEffect(() => {
    function onDocClick(event) {
      if (menuRef.current?.contains(event.target)) return;
      setOpenId(null);
    }
    document.addEventListener('click', onDocClick);
    return () => document.removeEventListener('click', onDocClick);
  }, []);

  return (
    <div className="rounded-card border border-line bg-white">
      <Table wrap={false}>
        <thead>
          <tr>
            <Th>Name</Th>
            <Th>Size mm</Th>
            <Th>File size</Th>
            <Th>Uploaded</Th>
            <Th className="text-right">Actions</Th>
          </tr>
        </thead>
        <tbody>
          {models.length ? (
            models.map((model) => (
              <tr key={model.id}>
                <Td className="font-semibold">{model.name}</Td>
                <Td>{formatSizeMm(model.sizeMm)}</Td>
                <Td>{formatFileSize(model.bytes)}</Td>
                <Td>
                  <span className="block">{model.uploadedBy}</span>
                  <span className="block text-ui text-muted">{formatModelDate(model.createdAt)}</span>
                </Td>
                <Td className="relative text-right">
                  <Button
                    kind="secondary"
                    aria-label={`Actions for ${model.name}`}
                    aria-expanded={openId === model.id}
                    onClick={() => setOpenId((current) => (current === model.id ? null : model.id))}
                  >
                    Actions
                  </Button>
                  {openId === model.id ? (
                    <div ref={menuRef}>
                      <Menu className="right-3 top-12">
                        <MenuItem onClick={() => { setOpenId(null); onDownload(model); }}>Download</MenuItem>
                        <MenuItem onClick={() => { setOpenId(null); onReplace(model); }}>Replace</MenuItem>
                        <MenuItem onClick={() => { setOpenId(null); onRename(model); }}>Rename</MenuItem>
                        <MenuItem onClick={() => { setOpenId(null); onDelete(model); }}>Delete</MenuItem>
                      </Menu>
                    </div>
                  ) : null}
                </Td>
              </tr>
            ))
          ) : (
            <tr>
              <Td colSpan="5" className="text-ui text-muted">No models yet</Td>
            </tr>
          )}
        </tbody>
      </Table>
    </div>
  );
}
