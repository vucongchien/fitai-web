import { Field } from "../ui/primitives";
import { adhocFieldLabels, type AdhocField } from "./adhoc-model";

export function PrescriptionFields({
  fields,
  value,
  onChange,
  disabled,
}: {
  fields: readonly AdhocField[];
  value(field: AdhocField): string;
  onChange(field: AdhocField, text: string): void;
  disabled: boolean;
}) {
  return fields.map((field) => (
    <Field
      key={field}
      label={adhocFieldLabels[field]}
      keyboardType={field === "weight" ? "decimal-pad" : "number-pad"}
      editable={!disabled}
      value={value(field)}
      onChangeText={(text) => onChange(field, text)}
    />
  ));
}
