import { FieldError } from "@/components/forms/field-error";
import { Input, type InputProps } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type FormInputProps = InputProps & { id: string; label: string; error?: string };

/** Label, input and error for one React Hook Form field: `<FormInput {...register("name")} />`. */
export function FormInput({ id, label, error, ...props }: FormInputProps) {
  const errorId = `${id}-error`;
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      <Input
        id={id}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? errorId : undefined}
        {...props}
      />
      <FieldError id={errorId} message={error} />
    </div>
  );
}
