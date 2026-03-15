import { useTheme } from "@/context/ThemeContext";
import { lightColors, darkColors, AppColors } from "@/constants/colors";

export function useColors(): AppColors {
  const { isDark } = useTheme();
  return isDark ? darkColors : lightColors;
}
