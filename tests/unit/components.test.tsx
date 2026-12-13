import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Button } from "@/components/ui/button";
import { CodeInput, formatCode, normalizeCode } from "@/components/ui/code-input";
import { ScaleRating } from "@/components/ui/scale-rating";
import { SelectTiles } from "@/components/ui/select-tiles";
import { Progress } from "@/components/ui/progress";
import { ProgressRing } from "@/components/ui/progress-ring";
import { Avatar } from "@/components/ui/avatar";

describe("code helpers", () => {
  it("normalizes and formats JOY-7B-2026", () => {
    expect(normalizeCode("joy-7b 2026!!", [3, 2, 4])).toBe("JOY7B2026");
    expect(formatCode("JOY7B2026", [3, 2, 4])).toBe("JOY-7B-2026");
    expect(formatCode("JOY7", [3, 2, 4])).toBe("JOY-7");
    expect(normalizeCode("JOY7B2026EXTRA", [3, 2, 4])).toBe("JOY7B2026");
  });
});

function CodeHarness({ onComplete }: { onComplete: (v: string) => void }) {
  const [v, setV] = useState("");
  return <CodeInput label="Klassencode" value={v} onChange={setV} onComplete={onComplete} />;
}

describe("CodeInput", () => {
  it("accepts typing and paste, formats, and fires onComplete", async () => {
    const done = vi.fn();
    render(<CodeHarness onComplete={done} />);
    const input = screen.getByLabelText("Klassencode");
    await userEvent.click(input);
    await userEvent.paste("joy 7b-2026");
    expect(input).toHaveValue("JOY-7B-2026");
    expect(done).toHaveBeenCalledWith("JOY7B2026");
  });
});

describe("Button", () => {
  it("is disabled and busy while loading", () => {
    render(
      <Button loading loadingLabel="Wird gespeichert">
        Speichern
      </Button>,
    );
    const btn = screen.getByRole("button");
    expect(btn).toBeDisabled();
    expect(btn).toHaveAttribute("aria-busy", "true");
    expect(screen.getByRole("status")).toHaveTextContent("Wird gespeichert");
  });
});

describe("ScaleRating", () => {
  it("is optional (nothing preselected) and selects by click", async () => {
    const onChange = vi.fn();
    render(<ScaleRating label="Energie" onChange={onChange} lowLabel="sehr wenig" highLabel="sehr viel" />);
    const group = screen.getByRole("radiogroup", { name: "Energie" });
    expect(group.querySelectorAll('[aria-checked="true"]')).toHaveLength(0);
    await userEvent.click(screen.getByRole("radio", { name: "4" }));
    expect(onChange).toHaveBeenCalledWith(4);
    expect(screen.getByRole("radio", { name: "1 – sehr wenig" })).toBeInTheDocument();
  });
});

function TilesHarness() {
  const [v, setV] = useState<string[]>(["a", "b", "c"]);
  return (
    <SelectTiles
      legend="Ziele"
      options={["a", "b", "c", "d", "e"].map((x) => ({ value: x, label: x.toUpperCase(), icon: null }))}
      value={v}
      onChange={setV}
      max={4}
      limitMessage="Limit erreicht"
    />
  );
}

describe("SelectTiles", () => {
  it("allows at most four selections", async () => {
    render(<TilesHarness />);
    await userEvent.click(screen.getByLabelText("D"));
    expect(screen.getByLabelText("D")).toBeChecked();
    expect(screen.getByLabelText("E")).toBeDisabled();
    expect(screen.getByText("Limit erreicht")).toBeInTheDocument();
    await userEvent.click(screen.getByLabelText("A"));
    expect(screen.getByLabelText("E")).toBeEnabled();
  });
});

describe("progress indicators", () => {
  it("clamps and exposes values", () => {
    render(<Progress value={142} label="Fortschritt" />);
    expect(screen.getByRole("progressbar", { name: "Fortschritt" })).toHaveAttribute("aria-valuenow", "100");
  });
  it("ring has an accessible summary", () => {
    render(<ProgressRing value={72.4} label="Lernaktivität" />);
    expect(screen.getByRole("img", { name: "Lernaktivität: 72 %" })).toBeInTheDocument();
  });
});

describe("Avatar", () => {
  it("builds initials", () => {
    const { container, rerender } = render(<Avatar name="Frau Berger" />);
    expect(container.firstElementChild).toHaveAttribute("data-initials", "FB");
    rerender(<Avatar name="Mia" />);
    expect(container.firstElementChild).toHaveAttribute("data-initials", "MI");
  });
});
