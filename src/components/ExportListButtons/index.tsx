import { Button } from "mzinga/components/elements";
import { useConfig } from "mzinga/components/utilities";
import { useSearchParams } from "mzinga/dist/admin/components/utilities/SearchParams";
import qs from "qs";
import React, { useState } from "react";
import { useTranslation } from "react-i18next";
import { createUseStyles } from "react-jss";

const useStyles = createUseStyles({
  buttons: {
    display: "flex",
    justifyContent: "flex-end",
    "& button": {
      margin: "0 8px",
      "&:last-of-type": {
        marginRight: 0,
      },
    },
  },
});
const ExportTypes = {
  JSON: "json",
  CSV: "csv",
};

const fileNameFrom = (res: Response, fallback: string): string => {
  const disposition = res.headers?.get?.("Content-Disposition") || "";
  const match = /filename="([^"]+)"/.exec(disposition);
  return match ? match[1] : fallback;
};

const ExportButton = ({ onClick, type, disabled }) => {
  const { t } = useTranslation("general");
  return (
    <Button
      type="submit"
      onClick={() => onClick(type)}
      disabled={disabled}
      data-testid={`export-list-${type}`}
    >
      {t(`export-list-${type}`)}
    </Button>
  );
};

export const ExportListButtons = ({ collection }) => {
  const params = useSearchParams();
  const classes = useStyles();
  const [isExporting, setIsExporting] = useState(false);
  const [hasFailed, setHasFailed] = useState(false);
  const { t } = useTranslation("general");
  const { slug } = collection || {};
  const config = useConfig();
  if (!(config && config.serverURL)) {
    return null;
  }
  const {
    routes: { api },
    serverURL,
  } = config;
  const exportList = async (exportType: string) => {
    setIsExporting(true);
    setHasFailed(false);
    try {
      const query = qs.stringify({
        where: params?.where,
        search: params?.search,
        sort: params?.sort,
        type: exportType,
      });
      const res = await fetch(`${serverURL}${api}/${slug}/export?${query}`, {
        credentials: "include",
        method: "GET",
      });
      if (!res.ok) {
        setHasFailed(true);
        return;
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = fileNameFrom(res, `exports-${slug}.${exportType}`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    } catch {
      setHasFailed(true);
    } finally {
      setIsExporting(false);
    }
  };
  return (
    <div className={classes.buttons}>
      {hasFailed && (
        <span role="alert">{t("export-list-failed", "Export failed")}</span>
      )}
      <ExportButton
        type={ExportTypes.CSV}
        onClick={exportList}
        disabled={isExporting}
      />
      <ExportButton
        type={ExportTypes.JSON}
        onClick={exportList}
        disabled={isExporting}
      />
    </div>
  );
};
