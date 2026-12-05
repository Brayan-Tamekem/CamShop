import React from "react";

export default function FormField({
  id,
  label,
  type = "text",
  value,
  onChange,
  required = false,
  minLength,
  pattern,
  autoComplete,
  placeholder,
  onInvalid,
}) {
  return (
    <label className="form-field" htmlFor={id}>
      <span>{label}</span>
      <input
        id={id}
        name={id}
        type={type}
        value={value}
        onChange={onChange}
        required={required}
        minLength={minLength}
        pattern={pattern}
        autoComplete={autoComplete}
        placeholder={placeholder}
        onInvalid={onInvalid}
      />
    </label>
  );
}
