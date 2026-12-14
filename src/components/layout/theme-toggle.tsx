import { Monitor, Moon, Sun } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useTheme } from "@/providers/theme-provider";

const choices = {
  light: { label: "فاتح", icon: Sun },
  dark: { label: "داكن", icon: Moon },
  system: { label: "حسب النظام", icon: Monitor },
};

export function ThemeToggle({ storefront = false }: { storefront?: boolean }) {
  const { preference, setPreference } = useTheme();
  const { icon: SelectedIcon, label } = choices[preference];

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          type="button"
          variant="outline"
          size="icon"
          className="size-11 rounded-xl border-input bg-card"
          aria-label={`المظهر: ${label}`}
          title="تغيير المظهر"
        >
          <SelectedIcon className="size-5" aria-hidden="true" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-36 shadow-menu">
        <DropdownMenuLabel>المظهر</DropdownMenuLabel>
        <DropdownMenuRadioGroup
          value={preference}
          onValueChange={setPreference}
        >
          {Object.entries(choices).map(
            ([value, { label: choiceLabel, icon: Icon }]) => (
              <DropdownMenuRadioItem
                className={storefront ? "min-h-11" : undefined}
                key={value}
                value={value}
              >
                <Icon aria-hidden="true" />
                {choiceLabel}
              </DropdownMenuRadioItem>
            ),
          )}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
