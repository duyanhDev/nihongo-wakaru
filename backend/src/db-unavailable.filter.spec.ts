import { Controller, Get, INestApplication } from "@nestjs/common";
import { HttpAdapterHost } from "@nestjs/core";
import { Test } from "@nestjs/testing";
import request from "supertest";
import { DbUnavailableFilter } from "./db-unavailable.filter";

let err: any;
@Controller()
class C {
  @Get("x") x() {
    throw err;
  }
}

describe("DbUnavailableFilter", () => {
  let app: INestApplication;
  beforeAll(async () => {
    app = (await Test.createTestingModule({ controllers: [C] }).compile()).createNestApplication();
    app.useGlobalFilters(new DbUnavailableFilter(app.get(HttpAdapterHost).httpAdapter));
    await app.init();
    jest.spyOn(console, "warn").mockImplementation(() => {});
  });
  afterAll(() => app.close());

  it("turns an unreachable DB into 503", async () => {
    err = Object.assign(new Error("Can't reach database server"), { code: "P1001" });
    const res = await request(app.getHttpServer()).get("/x").expect(503);
    expect(res.body.message).toMatch(/cơ sở dữ liệu/);
  });

  it("leaves other errors alone", async () => {
    err = new Error("boom");
    await request(app.getHttpServer()).get("/x").expect(500);
  });
});
