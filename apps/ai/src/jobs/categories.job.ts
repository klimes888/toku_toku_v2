import type { TranslationJobConfig } from "@repo/ai";
import type { SupportedLocale } from "@repo/types";

import { PayloadDataClient } from "../clients/db.client";
import type {
  CategoryRecord,
  CategoryUpdateInput,
} from "../types/category.types";

const targetLocales: SupportedLocale[] = ["ja", "ko"];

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
      const tasks = [];

      const titleEn = item.title?.en?.trim();
      if (titleEn) {
        tasks.push({
          documentId: item.id,
          field: "title",
          kind: "label" as const,
          promptProfile: "taxonomy-label" as const,
          sourceLocale: "en" as const,
          sourceText: titleEn,
          targetLocales,
          taskId: buildTaskId(item.id, "title"),
          context: [item.slug, item.full_path].filter(
            (value): value is string => Boolean(value),
          ),
        });
      }

      const descriptEn = item.descript?.en?.trim();
      if (descriptEn) {
        tasks.push({
          documentId: item.id,
          field: "descript",
          kind: "description" as const,
          promptProfile: "plain-description" as const,
          sourceLocale: "en" as const,
          sourceText: descriptEn,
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

      return isBlank(item.title?.en) && isBlank(item.descript?.en);
    },
  };
}
