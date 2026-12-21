import { UserId } from "@/modules/shared/domain/identifiers";
import { Email, Password } from "@/modules/shared/domain/value-objects";
import { DateTime } from "luxon";
import { User } from "../../domain/user";
import { mapToUserBasicDto, mapToUserDetailedDto } from "./dtos.types";

function makeUser() {
  return User.restore({
    id: new UserId("user-1"),
    email: Email.from("user@example.com"),
    password: new Password("hashed"),
    createdAt: DateTime.utc(),
  });
}

describe("user DTO mappers", () => {
  it("keeps the user id on the basic DTO", () => {
    expect(mapToUserBasicDto(makeUser()).id).toBe("user-1");
  });

  it("keeps the user id on the detailed DTO", () => {
    expect(mapToUserDetailedDto(makeUser()).id).toBe("user-1");
  });
});
