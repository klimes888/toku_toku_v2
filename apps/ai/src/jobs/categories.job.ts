import type { TranslationJobConfig } from "@repo/ai";
import type { SupportedLocale } from "@repo/types";

import { PayloadDataClient } from "../clients/db.client";
import type {
  CategoryRecord,
  CategoryUpdateInput,
} from "../types/category.types";

const targetLocales: SupportedLocale[] = ["en", "ko"];

function isBlank(value: string | undefined): boolean {
  return !value || value.trim().length === 0;
}

function buildTaskId(categoryId: string, field: string): string {
  return `categories:${categoryId}:${field}`;
}

export function createCategoriesTranslationJob(
  client: PayloadDataClient,
): TranslationJobConfig<CategoryRecord, CategoryUpdateInput> {
  return {
    async fetchBatch(args) {
      return client.fetchCategories(args);
    },
    getDocumentId(item) {
      return item.id;
    },
    getLogLabel(item) {
      return item.slug;
    },
    jobName: "categories",
    buildTasks(item, context) {
      const force = context.options.force === true;
      const tasks = [];

      const titleJa = item.title?.ja?.trim();
      if (
        titleJa &&
        (force || targetLocales.some((locale) => isBlank(item.title?.[locale])))
      ) {
        tasks.push({
          documentId: item.id,
          field: "title",
          kind: "label" as const,
          promptProfile: "taxonomy-label" as const,
          sourceLocale: "ja" as const,
          sourceText: titleJa,
          targetLocales,
          taskId: buildTaskId(item.id, "title"),
          context: [item.slug, item.full_path].filter(
            (value): value is string => Boolean(value),
          ),
        });
      }

      const descriptJa = item.descript?.ja?.trim();
      if (
        descriptJa &&
        (force ||
          targetLocales.some((locale) => isBlank(item.descript?.[locale])))
      ) {
        tasks.push({
          documentId: item.id,
          field: "descript",
          kind: "description" as const,
          promptProfile: "plain-description" as const,
          sourceLocale: "ja" as const,
          sourceText: descriptJa,
          targetLocales,
          taskId: buildTaskId(item.id, "descript"),
          context: [item.slug, item.full_path].filter(
            (value): value is string => Boolean(value),
          ),
        });
      }

      return tasks;
    },
    mergeResults(item, results) {
      if (results.length === 0) {
        return null;
      }

      const update: CategoryUpdateInput = {
        id: item.id,
      };

      for (const result of results) {
        if (result.field === "title") {
          update.title = {
            ...(item.title ?? {}),
            ...result.translations,
          };
        }

        if (result.field === "descript") {
          update.descript = {
            ...(item.descript ?? {}),
            ...result.translations,
          };
        }
      }

      return update;
    },
    async persist(update) {
      await client.updateCategory(update);
    },
    shouldSkip(item, context) {
      if (context.options.force) {
        return false;
      }

      const titleReady = targetLocales.every(
        (locale) => !isBlank(item.title?.[locale]),
      );
      const descriptJa = item.descript?.ja?.trim();
      const descriptReady =
        !descriptJa ||
        targetLocales.every((locale) => !isBlank(item.descript?.[locale]));

      return titleReady && descriptReady;
    },
  };
}
