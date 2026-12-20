"use client";

import {
  forwardRef,
  useId,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from "react";
import { ChevronDown } from "lucide-react";

interface FieldWrapperProps {
  label?: string;
  error?: string;
  hint?: string;
  required?: boolean;
}

function FieldChrome({
  label,
  error,
  hint,
  required,
  htmlFor,
  children,
}: FieldWrapperProps & { htmlFor?: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5">
      {label && (
        <label htmlFor={htmlFor} className="text-[13px] font-semibold text-foreground">
          {label} {required && <span className="text-danger">*</span>}
        </label>
      )}
      {children}
      {error ? (
        <p className="text-xs font-medium text-danger">{error}</p>
      ) : hint ? (
        <p className="text-xs text-muted-foreground">{hint}</p>
      ) : null}
    </div>
  );
}

/** Lớp nền dùng chung cho mọi ô nhập: viền mảnh, focus có vòng sáng màu thương hiệu. */
const baseControlClass =
  "h-11 w-full rounded-xl border bg-surface px-3.5 text-sm text-foreground shadow-xs transition-all duration-200 placeholder:text-muted-foreground/70 hover:border-border-strong focus:border-primary focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary/12 disabled:cursor-not-allowed disabled:bg-surface-muted disabled:opacity-70";

interface InputProps extends InputHTMLAttributes<HTMLInputElement>, FieldWrapperProps {
  /** Biểu tượng hiển thị bên trong ô, sát lề trái (ví dụ kính lúp cho ô tìm kiếm). */
  leadingIcon?: ReactNode;
  /** Nội dung phụ bên phải ô (đơn vị, nút xóa...). */
  trailing?: ReactNode;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(
  ({ label, error, hint, required, id, className = "", leadingIcon, trailing, ...rest }, ref) => {
    const autoId = useId();
    const controlId = id ?? autoId;
    return (
      <FieldChrome label={label} error={error} hint={hint} required={required} htmlFor={controlId}>
        <div className="relative">
          {leadingIcon && (
            <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground [&>svg]:h-4 [&>svg]:w-4">
              {leadingIcon}
            </span>
          )}
          <input
            ref={ref}
            id={controlId}
            className={`${baseControlClass} ${leadingIcon ? "pl-10" : ""} ${trailing ? "pr-10" : ""} ${
              error ? "border-danger focus:border-danger focus-visible:ring-danger/12" : "border-border"
            } ${className}`}
            {...rest}
          />
          {trailing && (
            <span className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground">{trailing}</span>
          )}
        </div>
      </FieldChrome>
    );
  }
);
Input.displayName = "Input";

interface TextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement>, FieldWrapperProps {}

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ label, error, hint, required, id, className = "", ...rest }, ref) => {
    const autoId = useId();
    const controlId = id ?? autoId;
    return (
      <FieldChrome label={label} error={error} hint={hint} required={required} htmlFor={controlId}>
        <textarea
          ref={ref}
          id={controlId}
          className={`${baseControlClass} h-auto min-h-[96px] resize-y py-2.5 leading-relaxed ${
            error ? "border-danger focus:border-danger focus-visible:ring-danger/12" : "border-border"
          } ${className}`}
          {...rest}
        />
      </FieldChrome>
    );
  }
);
Textarea.displayName = "Textarea";

interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement>, FieldWrapperProps {
  leadingIcon?: ReactNode;
}

export const Select = forwardRef<HTMLSelectElement, SelectProps>(
  ({ label, error, hint, required, id, className = "", leadingIcon, children, ...rest }, ref) => {
    const autoId = useId();
    const controlId = id ?? autoId;
    return (
      <FieldChrome label={label} error={error} hint={hint} required={required} htmlFor={controlId}>
        <div className="relative">
          {leadingIcon && (
            <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground [&>svg]:h-4 [&>svg]:w-4">
              {leadingIcon}
            </span>
          )}
          <select
            ref={ref}
            id={controlId}
            className={`${baseControlClass} cursor-pointer appearance-none pr-9 ${leadingIcon ? "pl-10" : ""} ${
              error ? "border-danger focus:border-danger focus-visible:ring-danger/12" : "border-border"
            } ${className}`}
            {...rest}
          >
            {children}
          </select>
          <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        </div>
      </FieldChrome>
    );
  }
);
Select.displayName = "Select";
