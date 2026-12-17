function cleanTypeName(value) {
  return String(value || '').trim();
}

export async function migrateProductTypes({
  products,
  findTypeByName,
  createType,
  log = () => {},
}) {
  const rows = await products.listWithoutTypeId();
  let migrated = 0;
  let createdTypes = 0;
  let skipped = 0;

  for (const row of rows) {
    const name = cleanTypeName(row.legacyType);
    if (!name) {
      skipped += 1;
      continue;
    }
    let type = await findTypeByName(row.projectId, name);
    if (!type) {
      try {
        type = await createType({
          projectId: row.projectId,
          name,
          createdBy: 'migration',
        });
        createdTypes += 1;
      } catch (err) {
        if (err.code !== 'TYPE_TAKEN') throw err;
        type = await findTypeByName(row.projectId, name);
        if (!type) throw err;
      }
    }
    const saved = await products.assignTypeId(row.projectId, row.id, type.id);
    if (saved) migrated += 1;
  }

  if (skipped) log(`SOS: skipped ${skipped} product(s) with neither typeId nor type`);
  if (migrated || createdTypes) {
    log(`SOS: migrated ${migrated} product(s) to typeId; created ${createdTypes} type(s)`);
  }
  return { migrated, createdTypes, skipped };
}
