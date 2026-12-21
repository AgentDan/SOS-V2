import { useState } from 'react';
import { Button } from '../../../shared/ui/Button.jsx';
import { ConfirmDeleteDialog } from '../../../shared/ui/ConfirmDeleteDialog.jsx';
import { Field } from '../../../shared/ui/Field.jsx';
import { Select } from '../../../shared/ui/Select.jsx';
import { Switch } from '../../../shared/ui/Switch.jsx';
import { TextInput } from '../../../shared/ui/TextInput.jsx';
import { defaultExtraLight } from '../model/environment.js';

function NumberField({ id, label, value, min, max, step, onChange }) {
  return (
    <Field id={id} label={label}>
      <TextInput
        id={id}
        type="number"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
    </Field>
  );
}

function ColorField({ id, label, value, onChange }) {
  return (
    <Field id={id} label={label}>
      <input
        id={id}
        type="color"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="h-10 w-full cursor-pointer rounded-ctl border border-line-strong bg-white px-1"
      />
    </Field>
  );
}

function RangeField({ id, label, value, min, max, step, onChange }) {
  return (
    <Field id={id} label={`${label}: ${Number(value).toFixed(2)}`}>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
        className="w-full"
      />
    </Field>
  );
}

function VecFields({ prefix, label, value, onChange }) {
  return (
    <div className="grid gap-2 sm:grid-cols-3">
      {['x', 'y', 'z'].map((axis) => (
        <NumberField
          key={axis}
          id={`${prefix}-${axis}`}
          label={`${label} ${axis}`}
          value={value?.[axis] ?? 0}
          min={-50}
          max={50}
          step={0.1}
          onChange={(next) => onChange({ ...value, [axis]: Number(next) })}
        />
      ))}
    </div>
  );
}

export function EnvironmentSettings({
  lighting,
  surroundings,
  disabled,
  saving,
  onLighting,
  onSurroundings,
  onSave,
}) {
  const [removeIndex, setRemoveIndex] = useState(null);

  function updateSun(patch) {
    onLighting({ ...lighting, sun: { ...lighting.sun, ...patch } });
  }

  function updateExtra(index, patch) {
    onLighting({
      ...lighting,
      extras: lighting.extras.map((item, itemIndex) => (itemIndex === index ? { ...item, ...patch } : item)),
    });
  }

  return (
    <div className="mt-4 grid gap-4">
      <section>
        <h3 className="m-0 text-ui font-semibold">Surroundings</h3>
        <div className="mt-2 grid gap-3 sm:grid-cols-3">
          <ColorField
            id="surroundings-background"
            label="Background"
            value={surroundings.background}
            onChange={(background) => onSurroundings({ ...surroundings, background })}
          />
          <RangeField
            id="surroundings-exposure"
            label="Exposure"
            min={0.2}
            max={2.5}
            step={0.05}
            value={surroundings.exposure}
            onChange={(exposure) => onSurroundings({ ...surroundings, exposure })}
          />
          <RangeField
            id="surroundings-environment"
            label="Environment intensity"
            min={0}
            max={2}
            step={0.05}
            value={surroundings.environmentIntensity}
            onChange={(environmentIntensity) => onSurroundings({ ...surroundings, environmentIntensity })}
          />
        </div>
      </section>

      <section>
        <h3 className="m-0 text-ui font-semibold">Lighting</h3>
        <div className="mt-2 grid gap-3 sm:grid-cols-2">
          <ColorField
            id="ambient-color"
            label="Ambient color"
            value={lighting.ambient.color}
            onChange={(color) => onLighting({ ...lighting, ambient: { ...lighting.ambient, color } })}
          />
          <RangeField
            id="ambient-intensity"
            label="Ambient intensity"
            min={0}
            max={2}
            step={0.01}
            value={lighting.ambient.intensity}
            onChange={(intensity) => onLighting({ ...lighting, ambient: { ...lighting.ambient, intensity } })}
          />
          <ColorField
            id="sun-color"
            label="Sun color"
            value={lighting.sun.color}
            onChange={(color) => updateSun({ color })}
          />
          <RangeField
            id="sun-intensity"
            label="Sun intensity"
            min={0}
            max={4}
            step={0.01}
            value={lighting.sun.intensity}
            onChange={(intensity) => updateSun({ intensity })}
          />
        </div>
        <div className="mt-3">
          <VecFields
            prefix="sun-position"
            label="Sun"
            value={lighting.sun.position}
            onChange={(position) => updateSun({ position })}
          />
        </div>
        <div className="mt-3">
          <VecFields
            prefix="sun-target"
            label="Sun target"
            value={lighting.sun.target}
            onChange={(target) => updateSun({ target })}
          />
        </div>
        <div className="mt-3 flex items-center gap-2">
          <Switch
            id="sun-shadow"
            label="Sun shadows"
            checked={lighting.sun.castShadow}
            disabled={disabled}
            onChange={(castShadow) => updateSun({ castShadow })}
          />
          <span className="text-ui text-muted">Sun shadows</span>
        </div>
      </section>

      <section>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="m-0 text-ui font-semibold">Extra lights</h3>
          <Button
            kind="secondary"
            disabled={disabled || lighting.extras.length >= 8}
            onClick={() => onLighting({
              ...lighting,
              extras: [...lighting.extras, defaultExtraLight(lighting.extras.length)],
            })}
          >
            Add light
          </Button>
        </div>
        {lighting.extras.length === 0 ? (
          <p className="mt-2 mb-0 text-ui text-muted">No extra lights yet.</p>
        ) : (
          <div className="mt-3 grid gap-3">
            {lighting.extras.map((item, index) => (
              <div key={item.id} className="rounded-card border border-line p-3">
                <div className="grid gap-3 sm:grid-cols-3">
                  <Field id={`extra-type-${item.id}`} label="Type">
                    <Select
                      id={`extra-type-${item.id}`}
                      value={item.type}
                      onChange={(event) => updateExtra(index, { type: event.target.value })}
                    >
                      <option value="point">Point</option>
                      <option value="spot">Spot</option>
                      <option value="directional">Directional</option>
                    </Select>
                  </Field>
                  <ColorField
                    id={`extra-color-${item.id}`}
                    label="Color"
                    value={item.color}
                    onChange={(color) => updateExtra(index, { color })}
                  />
                  <RangeField
                    id={`extra-intensity-${item.id}`}
                    label="Intensity"
                    min={0}
                    max={4}
                    step={0.01}
                    value={item.intensity}
                    onChange={(intensity) => updateExtra(index, { intensity })}
                  />
                </div>
                <div className="mt-3">
                  <VecFields
                    prefix={`extra-position-${item.id}`}
                    label="Position"
                    value={item.position}
                    onChange={(position) => updateExtra(index, { position })}
                  />
                </div>
                {item.type !== 'point' ? (
                  <div className="mt-3">
                    <VecFields
                      prefix={`extra-target-${item.id}`}
                      label="Target"
                      value={item.target || { x: 0, y: 0, z: 0 }}
                      onChange={(target) => updateExtra(index, { target })}
                    />
                  </div>
                ) : null}
                {item.type === 'spot' ? (
                  <div className="mt-3">
                    <RangeField
                      id={`extra-angle-${item.id}`}
                      label="Angle"
                      min={0.1}
                      max={Math.PI / 2}
                      step={0.01}
                      value={item.angle || Math.PI / 6}
                      onChange={(angle) => updateExtra(index, { angle })}
                    />
                  </div>
                ) : null}
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Switch
                      id={`extra-shadow-${item.id}`}
                      label="Shadows"
                      checked={item.castShadow === true}
                      disabled={disabled}
                      onChange={(castShadow) => updateExtra(index, { castShadow })}
                    />
                    <span className="text-ui text-muted">Shadows</span>
                  </div>
                  <Button
                    kind="danger"
                    disabled={disabled}
                    onClick={() => setRemoveIndex(index)}
                  >
                    Remove
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <div>
        <Button disabled={disabled || saving} onClick={onSave}>
          {saving ? 'Saving…' : 'Save lighting'}
        </Button>
      </div>
      {removeIndex != null && lighting.extras[removeIndex] ? (
        <ConfirmDeleteDialog
          title="Remove extra light?"
          message="Remove this extra light from the scene?"
          confirmValue={`Light ${removeIndex + 1}`}
          actionLabel="Remove light"
          busyLabel="Removing…"
          onConfirm={() => {
            onLighting({
              ...lighting,
              extras: lighting.extras.filter((_, itemIndex) => itemIndex !== removeIndex),
            });
            setRemoveIndex(null);
          }}
          onClose={() => setRemoveIndex(null)}
        />
      ) : null}
    </div>
  );
}
