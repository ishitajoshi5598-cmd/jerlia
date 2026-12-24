import { inputClass, labelClass } from "./AdminFormFields";

export type DetailBoxForm = { key: string; title: string; text: string };

export const MAX_DETAIL_BOXES = 10;

let keySeq = 0;
export function newDetailBox(title = "", text = ""): DetailBoxForm {
  keySeq += 1;
  return { key: `box-${keySeq}`, title, text };
}

/** Extra title and text boxes for one product, in the order customers see them. */
export function DetailBoxesEditor({
  boxes,
  onChange,
}: {
  boxes: DetailBoxForm[];
  onChange: (boxes: DetailBoxForm[]) => void;
}) {
  const update = (key: string, change: Partial<DetailBoxForm>) =>
    onChange(boxes.map((box) => (box.key === key ? { ...box, ...change } : box)));

  const move = (index: number, by: -1 | 1) => {
    const next = [...boxes];
    const [box] = next.splice(index, 1);
    next.splice(index + by, 0, box);
    onChange(next);
  };

  return (
    <div>
      <h3 className="text-sm text-midnight">Extra detail boxes</h3>
      <p className="mt-1 text-xs text-stone">
        Add a box for anything else customers should know. Each one opens under Your ring on the
        ring page.
      </p>
      {boxes.map((box, index) => (
        <fieldset key={box.key} className="mt-4 min-w-0 border border-line bg-white p-4">
          <legend className="px-1 text-sm font-medium text-midnight">Box {index + 1}</legend>
          <label htmlFor={`${box.key}-title`} className={labelClass}>
            Title
          </label>
          <input
            id={`${box.key}-title`}
            type="text"
            maxLength={80}
            value={box.title}
            onChange={(event) => update(box.key, { title: event.target.value })}
            placeholder="For example, Stone origin"
            className={inputClass}
          />
          <label htmlFor={`${box.key}-text`} className={`${labelClass} mt-4`}>
            Text
          </label>
          <textarea
            id={`${box.key}-text`}
            rows={3}
            maxLength={2000}
            value={box.text}
            onChange={(event) => update(box.key, { text: event.target.value })}
            className={inputClass}
          />
          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              disabled={index === 0}
              onClick={() => move(index, -1)}
              aria-label={`Move box ${index + 1} up`}
              className="admin-btn-secondary disabled:opacity-40"
            >
              Move up
            </button>
            <button
              type="button"
              disabled={index === boxes.length - 1}
              onClick={() => move(index, 1)}
              aria-label={`Move box ${index + 1} down`}
              className="admin-btn-secondary disabled:opacity-40"
            >
              Move down
            </button>
            <button
              type="button"
              onClick={() => onChange(boxes.filter((item) => item.key !== box.key))}
              aria-label={`Remove box ${index + 1}`}
              className="admin-btn-danger"
            >
              Remove
            </button>
          </div>
        </fieldset>
      ))}
      {boxes.length < MAX_DETAIL_BOXES ? (
        <button
          type="button"
          onClick={() => onChange([...boxes, newDetailBox()])}
          className="admin-btn-secondary mt-4"
        >
          Add new box
        </button>
      ) : (
        <p className="mt-4 text-xs text-stone">You have added all {MAX_DETAIL_BOXES} boxes.</p>
      )}
    </div>
  );
}
