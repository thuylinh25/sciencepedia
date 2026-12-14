import { SUBSHELL_COLORS, type SubshellLetter } from "@/lib/electron-configuration/config";

/** Chữ mũi tên/nhãn phân lớp: tông sáng trên nền tối, tông đậm trên nền sáng. */
export const LETTER_TEXT: Record<SubshellLetter, string> = {
  s: "text-cyan-700 dark:text-cyan-200",
  p: "text-green-700 dark:text-green-200",
  d: "text-amber-700 dark:text-amber-200",
  f: "text-purple-700 dark:text-purple-200",
};

/**
 * "3d6" dạng token → chữ có số mũ, giữ màu theo phân lớp.
 * `onDark` cho sân khấu mô hình nguyên tử (nền tối ở cả hai theme):
 * dùng thẳng màu phân lớp thay vì tông theo theme.
 */
export function ConfigTokens({
  tokens,
  className,
  onDark = false,
}: {
  tokens: { id: string; count: number }[];
  className?: string;
  onDark?: boolean;
}) {
  return (
    <span className={className}>
      {tokens.map((tok, i) => {
        const letter = tok.id[1] as SubshellLetter;
        return (
          <span
            key={tok.id}
            className={onDark ? undefined : LETTER_TEXT[letter]}
            style={onDark ? { color: SUBSHELL_COLORS[letter] } : undefined}
          >
            {i > 0 ? " " : ""}
            {tok.id}
            <sup>{tok.count}</sup>
          </span>
        );
      })}
    </span>
  );
}

/** Dạng rút gọn dạng chuỗi của dữ kiện, tô màu từng token phân lớp. */
export function SemanticText({ semantic, onDark = false }: { semantic: string; onDark?: boolean }) {
  return (
    <span>
      {semantic.split(" ").map((tok, i) => {
        const m = tok.match(/^(\d)([spdf])(\d+)$/);
        const letter = m?.[2] as SubshellLetter | undefined;
        return (
          <span key={i}>
            {i > 0 ? " " : ""}
            {m && letter ? (
              <span
                className={onDark ? undefined : LETTER_TEXT[letter]}
                style={onDark ? { color: SUBSHELL_COLORS[letter] } : undefined}
              >
                {m[1]}
                {m[2]}
                <sup>{m[3]}</sup>
              </span>
            ) : (
              tok
            )}
          </span>
        );
      })}
    </span>
  );
}
