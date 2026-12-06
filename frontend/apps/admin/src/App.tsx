import { getHealth } from "@qozon/api";
import { formatSom } from "@qozon/i18n";
import { Button } from "@qozon/ui";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";

import styles from "./App.module.css";

export interface AppProps {
  appName: string;
}

export function App({ appName }: AppProps) {
  const { t } = useTranslation();
  const { data, isPending, isError, refetch, isFetching } = useQuery({
    queryKey: ["health"],
    queryFn: () => getHealth(),
    retry: false,
  });

  const healthy = data?.status === "ok";
  const dotClass = isPending || isError ? "" : healthy ? styles.ok : styles.down;
  const statusText = isPending
    ? t("health.checking")
    : isError
      ? t("health.down")
      : healthy
        ? t("health.ok")
        : t("health.down");

  return (
    <main className={styles.shell}>
      <section className={styles.card}>
        <h1 className={styles.brand}>
          Qozon · <span className={styles.app}>{appName}</span>
        </h1>

        <div className={styles.row}>
          <span className={`${styles.dot} ${dotClass}`} aria-hidden="true" />
          <span>{statusText}</span>
        </div>

        <p className={styles.meta}>
          db: {String(data?.db ?? "—")} · redis: {String(data?.redis ?? "—")}
        </p>

        <Button onClick={() => refetch()} disabled={isFetching}>
          {isFetching ? t("health.checking") : "Yangilash"}
        </Button>

        <p className={styles.demo}>{formatSom(93000)}</p>
      </section>
    </main>
  );
}
