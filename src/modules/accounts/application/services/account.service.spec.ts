import { AccountId, UserId } from "@/modules/shared/domain/identifiers";
import { Account } from "../../domain/account";
import { AccountRepository } from "../../domain/repositories";
import { AccountUserResolver } from "../contracts/user-resolver";
import { AccountService } from "./account.service";

describe("AccountService ownership guard", () => {
  const ownerId = new UserId("user-1");
  const foreignUserId = new UserId("user-2");

  function buildService() {
    const ownerAccount = Account.cash("Wallet", ownerId, new AccountId("acc-1"));
    const repository = {
      findById: jest.fn(async (id: AccountId) =>
        id.value === "acc-1" ? ownerAccount : undefined
      ),
      save: jest.fn(async () => undefined),
      delete: jest.fn(async () => undefined),
    } as unknown as AccountRepository;
    const userResolver = {
      resolveOne: jest.fn(async () => undefined),
    } as unknown as AccountUserResolver;
    const service = new AccountService(repository, userResolver);
    return { service, repository };
  }

  describe("editAccount", () => {
    it("rejects an account owned by another user without saving", async () => {
      const { service, repository } = buildService();

      await expect(
        service.editAccount("acc-1", { name: "Renamed" }, foreignUserId.value)
      ).rejects.toMatchObject({ code: 404 });

      expect(repository.save).not.toHaveBeenCalled();
    });

    it("updates an account owned by the caller", async () => {
      const { service, repository } = buildService();

      await service.editAccount(
        "acc-1",
        { name: "Renamed" },
        ownerId.value
      );

      expect(repository.save).toHaveBeenCalledTimes(1);
    });
  });

  describe("deleteAccount", () => {
    it("rejects an account owned by another user without deleting", async () => {
      const { service, repository } = buildService();

      await expect(
        service.deleteAccount("acc-1", foreignUserId.value)
      ).rejects.toMatchObject({ code: 404 });

      expect(repository.delete).not.toHaveBeenCalled();
    });

    it("deletes an account owned by the caller", async () => {
      const { service, repository } = buildService();

      await service.deleteAccount("acc-1", ownerId.value);

      expect(repository.delete).toHaveBeenCalledTimes(1);
    });
  });

  describe("getAccount", () => {
    it("returns undefined for an account owned by another user", async () => {
      const { service } = buildService();

      await expect(
        service.getAccount("acc-1", foreignUserId.value)
      ).resolves.toBeUndefined();
    });
  });
});
