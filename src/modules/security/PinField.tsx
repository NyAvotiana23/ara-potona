export function PinField(props: { label: string; value: string; onChange: (pin: string) => void }) {
  return (
    <label className="ap-lock__field">
      <span>{props.label}</span>
      <input
        className="ap-input ap-lock__pin"
        type="password"
        inputMode="numeric"
        autoComplete="off"
        maxLength={8}
        value={props.value}
        onChange={(e) => props.onChange(e.target.value.replace(/\D/g, ''))}
      />
    </label>
  );
}
