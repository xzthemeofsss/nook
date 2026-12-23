import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { ArrowLeft, Loader2, Search } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import Layout from "@/components/common/layout";
import { PageHeader } from "@/components/common/page-chrome/page-header";
import PageTitle from "@/components/page-title";
import { ProjectIcon } from "@/components/project-icon/project-icon";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import useGlobalSearch from "@/hooks/queries/search/use-global-search";
import { getPriorityIcon } from "@/lib/priority";

export const Route = createFileRoute(
  "/_layout/_authenticated/dashboard/workspace/$workspaceId/search",
)({
  component: SearchComponent,
});

function SearchComponent() {
  const { t } = useTranslation();
  const { workspaceId } = Route.useParams();
  const navigate = useNavigate();
  const [searchInput, setSearchInput] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const { data, isLoading, isFetching } = useGlobalSearch({
    q: debouncedQuery,
    workspaceId,
    type: "tasks",
  });

  const handleInputChange = useCallback((value: string) => {
    setSearchInput(value);

    if (debounceRef.current) {
      clearTimeout(debounceRef.current);
    }

    debounceRef.current = setTimeout(() => {
      setDebouncedQuery(value.trim());
    }, 300);
  }, []);

  useEffect(() => {
    return () => {
      if (debounceRef.current) {
        clearTimeout(debounceRef.current);
      }
    };
  }, []);

  const results = data?.results ?? [];
  const hasQuery = debouncedQuery.length > 0;
  const showLoading = hasQuery && (isLoading || isFetching);

  const quickSearchSuggestions = useMemo(
    () => [
      t("workspace:search.suggestionHighPriority"),
      t("workspace:search.suggestionBug"),
      t("workspace:search.suggestionFeature"),
      t("workspace:search.suggestionInProgress"),
      t("workspace:search.suggestionCompleted"),
    ],
    [t],
  );

  return (
    <>
      <PageTitle title={t("workspace:search.pageTitle")} />
      <PageHeader
        actions={
          <Link
            to="/dashboard/workspace/$workspaceId"
            params={{ workspaceId }}
            aria-label={t("workspace:search.backToDashboard")}
            className="inline-flex h-7 items-center gap-1.5 rounded-md px-2 text-xs text-muted-foreground hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
          >
            <ArrowLeft className="w-4 h-4" />
            <span className="hidden sm:inline">
              {t("workspace:search.backToDashboard")}
            </span>
          </Link>
        }
      >
        <div className="relative flex min-w-0 flex-1 items-center gap-2">
          <Search className="size-3.5 shrink-0 text-muted-foreground" />
          <Input
            placeholder={t("workspace:search.placeholder")}
            value={searchInput}
            onChange={(e) => handleInputChange(e.target.value)}
            aria-label={t("workspace:search.pageTitle")}
            type="search"
            unstyled
            className="min-w-0 flex-1 text-base sm:text-[13px] [&_[data-slot=input]]:px-0"
            autoFocus
          />
          {showLoading && (
            <Loader2 className="size-4 shrink-0 animate-spin text-muted-foreground" />
          )}
        </div>
      </PageHeader>
      <Layout.Content>
        <div className="px-(--page-gutter) py-2 text-[13px]">
          <p className="px-3 py-1.5 text-xs text-muted-foreground">
            {t("workspace:search.hint")}
          </p>
          {hasQuery ? (
            <div>
              {showLoading && results.length === 0 ? (
                <div className="flex items-center justify-center py-12">
                  <div className="text-center space-y-4">
                    <Loader2 className="w-8 h-8 animate-spin text-muted-foreground mx-auto" />
                    <p className="text-sm text-muted-foreground">
                      {t("workspace:search.searching")}
                    </p>
                  </div>
                </div>
              ) : results.length > 0 ? (
                <div className="space-y-px">
                  <p className="rounded-lg bg-muted px-3 py-2 text-xs text-muted-foreground">
                    {t("workspace:search.resultsFound", {
                      count: data?.totalCount ?? results.length,
                    })}
                  </p>
                  {results.map((result) => (
                    <button
                      key={result.id}
                      type="button"
                      onClick={() => {
                        if (result.type === "task" && result.projectId) {
                          navigate({
                            to: "/dashboard/workspace/$workspaceId/project/$projectId/task/$taskId",
                            params: {
                              workspaceId,
                              projectId: result.projectId,
                              taskId: result.id,
                            },
                          });
                        }
                      }}
                      className="w-full flex items-center gap-2.5 h-11 px-3 sm:gap-3 rounded-lg hover:bg-accent/60 transition-colors text-left"
                    >
                      <div className="flex-shrink-0 first:[&_svg]:h-4 first:[&_svg]:w-4">
                        {getPriorityIcon(result.priority ?? "")}
                      </div>

                      {result.projectSlug && result.taskNumber && (
                        <span className="text-xs tabular-nums text-muted-foreground flex-shrink-0">
                          {result.projectSlug}-{result.taskNumber}
                        </span>
                      )}

                      <div className="flex-1 min-w-0">
                        <span className="text-[13px] font-medium text-foreground truncate block">
                          {result.title}
                        </span>
                      </div>

                      {result.projectName && (
                        <span className="hidden max-w-[30%] items-center gap-1.5 text-xs text-muted-foreground flex-shrink-0 sm:inline-flex">
                          <ProjectIcon
                            icon={result.projectIcon}
                            className="size-3.5 shrink-0 text-muted-foreground"
                          />
                          <span className="truncate">{result.projectName}</span>
                        </span>
                      )}

                      {result.status && (
                        <span className="max-w-[25%] truncate text-xs px-2 py-0.5 rounded-full border border-border text-muted-foreground flex-shrink-0">
                          {result.status}
                        </span>
                      )}
                    </button>
                  ))}
                </div>
              ) : (
                <div className="mx-auto max-w-xl px-4 py-[15vh] text-center">
                  <Search className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
                  <p className="font-medium mb-1">
                    {t("workspace:search.noResultsTitle")}
                  </p>
                  <p className="text-muted-foreground">
                    {t("workspace:search.noResultsDescription")}
                  </p>
                </div>
              )}
            </div>
          ) : (
            <div className="mx-auto max-w-xl px-4 py-[15vh] text-center">
              <Search
                strokeWidth={1}
                className="w-16 h-16 text-muted-foreground mx-auto mb-4"
              />
              <h2 className="font-medium mb-1">
                {t("workspace:search.startTitle")}
              </h2>
              <p className="text-muted-foreground mb-6">
                {t("workspace:search.startDescription")}
              </p>

              <div className="space-y-2">
                <p className="text-sm font-medium text-muted-foreground">
                  {t("workspace:search.quickSearchesLabel")}
                </p>
                <div className="flex flex-wrap gap-2 justify-center">
                  {quickSearchSuggestions.map((suggestion) => (
                    <Button
                      key={suggestion}
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        if (debounceRef.current)
                          clearTimeout(debounceRef.current);
                        setSearchInput(suggestion);
                        setDebouncedQuery(suggestion);
                      }}
                      className="rounded-md text-xs"
                    >
                      {suggestion}
                    </Button>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      </Layout.Content>
    </>
  );
}
