import { useTranslations } from "use-intl";
import { useCallback } from "react";
import { ApiError } from "./api";

type ErrorCode = Parameters<ReturnType<typeof useTranslations<"errors">>>[0];

export function useErrorText() {
  const t = useTranslations("errors");
  return useCallback(
    (error: unknown) => {
      const code = (error instanceof ApiError ? error.code : error) as ErrorCode;
      return t(typeof code === "string" && t.has(code) ? code : "unknown");
    },
    [t],
  );
}
