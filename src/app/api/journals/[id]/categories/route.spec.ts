/**
 * @jest-environment node
 */

import { NextRequest } from "next/server";
import { provideSpendingCategoryServices } from "@/modules/spending-categories/spending-category.module";
import { DELETE, GET, POST } from "./route";

jest.mock("next/cache", () => ({
  revalidateTag: jest.fn(),
}));

jest.mock("../../../../../modules/spending-categories/spending-category.module", () => ({
  provideSpendingCategoryServices: jest.fn(),
}));

const mockSpendingCategoryServices = {
  getSpendingCategoriesByJournal: jest.fn(),
  addSpendingCategory: jest.fn(),
  deleteSpendingCategory: jest.fn(),
};

const USER_HEADER = {
  "X-User-ID": JSON.stringify({ userId: "user-1" }),
};

function request(
  path: string,
  method: string,
  body?: unknown,
  headers: Record<string, string> = USER_HEADER
) {
  return new NextRequest(`http://localhost${path}`, {
    method,
    headers: { "Content-Type": "application/json", ...headers },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

function ctx(id = "journal-1") {
  return { params: Promise.resolve({ id }) };
}

const notFound = { code: 404, message: "Journal not found" };
const forbidden = {
  code: 403,
  message: "You do not have write access to this journal",
};

beforeEach(() => {
  jest.resetAllMocks();
  jest.spyOn(console, "log").mockImplementation(() => undefined);
  jest
    .mocked(provideSpendingCategoryServices)
    .mockReturnValue(
      mockSpendingCategoryServices as unknown as ReturnType<
        typeof provideSpendingCategoryServices
      >
    );
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe("/api/journals/[id]/categories", () => {
  it("returns 401 when the caller cannot be resolved", async () => {
    const res = await GET(
      request("/api/journals/journal-1/categories", "GET", undefined, {}),
      ctx()
    );

    expect(res.status).toBe(401);
    expect(
      mockSpendingCategoryServices.getSpendingCategoriesByJournal
    ).not.toHaveBeenCalled();
  });

  it("returns 404 when a non-member reads categories", async () => {
    mockSpendingCategoryServices.getSpendingCategoriesByJournal.mockRejectedValue(
      notFound
    );

    const res = await GET(
      request("/api/journals/journal-1/categories", "GET"),
      ctx()
    );

    expect(res.status).toBe(404);
    expect(
      mockSpendingCategoryServices.getSpendingCategoriesByJournal
    ).toHaveBeenCalledWith("journal-1", "user-1");
  });

  it("returns 404 when a non-member creates a category", async () => {
    mockSpendingCategoryServices.addSpendingCategory.mockRejectedValue(
      notFound
    );

    const res = await POST(
      request("/api/journals/journal-1/categories", "POST", {
        name: "Food",
        limit: 100,
        currency: "VND",
      }),
      ctx()
    );

    expect(res.status).toBe(404);
  });

  it("returns 403 and creates nothing when a read collaborator posts", async () => {
    mockSpendingCategoryServices.addSpendingCategory.mockRejectedValue(
      forbidden
    );

    const res = await POST(
      request("/api/journals/journal-1/categories", "POST", {
        name: "Food",
        limit: 100,
        currency: "VND",
      }),
      ctx()
    );

    expect(res.status).toBe(403);
  });

  it("returns 200 when a write collaborator posts", async () => {
    mockSpendingCategoryServices.addSpendingCategory.mockResolvedValue({
      id: "category-1",
    });

    const res = await POST(
      request("/api/journals/journal-1/categories", "POST", {
        name: "Food",
        limit: 100,
        currency: "VND",
      }),
      ctx()
    );

    expect(res.status).toBe(200);
    expect(
      mockSpendingCategoryServices.addSpendingCategory
    ).toHaveBeenCalledWith("journal-1", "Food", 100, "VND", "user-1");
  });

  it("returns 403 and deletes nothing when a read collaborator deletes", async () => {
    mockSpendingCategoryServices.deleteSpendingCategory.mockRejectedValue(
      forbidden
    );

    const res = await DELETE(
      request(
        "/api/journals/journal-1/categories?categoryId=category-1",
        "DELETE"
      )
    );

    expect(res.status).toBe(403);
  });

  it("returns 204 when a write collaborator deletes", async () => {
    mockSpendingCategoryServices.deleteSpendingCategory.mockResolvedValue(
      undefined
    );

    const res = await DELETE(
      request(
        "/api/journals/journal-1/categories?categoryId=category-1",
        "DELETE"
      )
    );

    expect(res.status).toBe(204);
    expect(
      mockSpendingCategoryServices.deleteSpendingCategory
    ).toHaveBeenCalledWith("category-1", "user-1");
  });
});
