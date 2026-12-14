import { beforeEach, describe, expect, it, vi } from "vitest";

const { prismaMock } = vi.hoisted(() => ({
  prismaMock: {
    incident: {
      findMany: vi.fn(),
      findFirst: vi.fn(),
      update: vi.fn(),
    },
  },
}));

vi.mock("../../config/database.js", () => ({
  prisma: prismaMock,
}));

import {
  getIncidents,
  getOpenIncidents,
  getIncident,
  acknowledgeIncident,
  resolveIncident,
} from "../incident.service.js";

describe("incident.service", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("getIncidents", () => {
    it("returns incidents for the specified user, newest first", async () => {
      const incidents = [{ id: "incident-1" }];
      prismaMock.incident.findMany.mockResolvedValue(incidents);

      const result = await getIncidents("user-1");

      expect(result).toEqual(incidents);
      expect(prismaMock.incident.findMany).toHaveBeenCalledWith({
        where: { userId: "user-1" },
        include: {
          monitor: {
            select: {
              id: true,
              name: true,
              url: true,
              status: true,
            },
          },
        },
        orderBy: { startedAt: "desc" },
      });
    });
  });

  describe("getOpenIncidents", () => {
    it("returns only OPEN and ACKNOWLEDGED incidents", async () => {
      const incidents = [{ id: "incident-1" }];
      prismaMock.incident.findMany.mockResolvedValue(incidents);

      const result = await getOpenIncidents("user-1");

      expect(result).toEqual(incidents);
      expect(prismaMock.incident.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            userId: "user-1",
            status: { in: ["OPEN", "ACKNOWLEDGED"] },
          },
          orderBy: { startedAt: "desc" },
        }),
      );
    });
  });

  describe("getIncident", () => {
    it("returns an incident belonging to the specified user", async () => {
      const incident = { id: "incident-1" };
      prismaMock.incident.findFirst.mockResolvedValue(incident);

      const result = await getIncident("user-1", "incident-1");

      expect(result).toEqual(incident);
      expect(prismaMock.incident.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            id: "incident-1",
            userId: "user-1",
          },
        }),
      );
    });

    it("returns null when the incident is not found", async () => {
      prismaMock.incident.findFirst.mockResolvedValue(null);

      const result = await getIncident("user-1", "missing-id");

      expect(result).toBeNull();
    });
  });

  describe("acknowledgeIncident", () => {
    it("changes an OPEN incident to ACKNOWLEDGED", async () => {
      prismaMock.incident.findFirst.mockResolvedValue({
        id: "incident-1",
        status: "OPEN",
      });

      const updatedIncident = {
        id: "incident-1",
        status: "ACKNOWLEDGED",
      };

      prismaMock.incident.update.mockResolvedValue(updatedIncident);

      const result = await acknowledgeIncident("user-1", "incident-1");

      expect(result).toEqual(updatedIncident);
      expect(prismaMock.incident.findFirst).toHaveBeenCalledWith({
        where: {
          id: "incident-1",
          userId: "user-1",
          status: "OPEN",
        },
      });
      expect(prismaMock.incident.update).toHaveBeenCalledWith({
        where: { id: "incident-1" },
        data: { status: "ACKNOWLEDGED" },
      });
    });

    it("returns null when the incident cannot be acknowledged", async () => {
      prismaMock.incident.findFirst.mockResolvedValue(null);

      const result = await acknowledgeIncident("user-1", "incident-1");

      expect(result).toBeNull();
      expect(prismaMock.incident.update).not.toHaveBeenCalled();
    });
  });

  describe("resolveIncident", () => {
    it("resolves an OPEN or ACKNOWLEDGED incident", async () => {
      prismaMock.incident.findFirst.mockResolvedValue({
        id: "incident-1",
        status: "ACKNOWLEDGED",
      });

      prismaMock.incident.update.mockImplementation(async (args) => ({
        id: "incident-1",
        ...args.data,
      }));

      const result = await resolveIncident("user-1", "incident-1");

      expect(result).toMatchObject({
        id: "incident-1",
        status: "RESOLVED",
      });

      expect(result?.resolvedAt).toBeInstanceOf(Date);

      expect(prismaMock.incident.findFirst).toHaveBeenCalledWith({
        where: {
          id: "incident-1",
          userId: "user-1",
          status: { in: ["OPEN", "ACKNOWLEDGED"] },
        },
      });

      expect(prismaMock.incident.update).toHaveBeenCalledWith({
        where: { id: "incident-1" },
        data: {
          status: "RESOLVED",
          resolvedAt: expect.any(Date),
        },
      });
    });

    it("returns null when the incident cannot be resolved", async () => {
      prismaMock.incident.findFirst.mockResolvedValue(null);

      const result = await resolveIncident("user-1", "incident-1");

      expect(result).toBeNull();
      expect(prismaMock.incident.update).not.toHaveBeenCalled();
    });
  });
});
