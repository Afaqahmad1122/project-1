import { Injectable } from "@nestjs/common";
import type { ResultSetHeader, RowDataPacket } from "mysql2/promise";
import { DatabaseService } from "../db/database.service";
import type { NewMedicine } from "../validation/admin.validation";

type MedicineRow = RowDataPacket & NewMedicine & { id: number };

@Injectable()
export class MedicinesRepository {
  constructor(private readonly database: DatabaseService) {}

  async create(organizationId: number, medicine: NewMedicine) {
    const [result] = await this.database.execute<ResultSetHeader>(`
      INSERT INTO medicines (organization_id, name, strength, dosage_form) VALUES (?, ?, ?, ?)
    `, [organizationId, medicine.name, medicine.strength, medicine.dosageForm]);
    return { id: result.insertId, ...medicine };
  }

  async list(organizationId: number, beforeId: number | undefined, limit: number) {
    const cursor = beforeId === undefined ? "" : "AND id < ?";
    const parameters = beforeId === undefined ? [organizationId, limit + 1] : [organizationId, beforeId, limit + 1];
    const [rows] = await this.database.execute<MedicineRow[]>(`
      SELECT id, name, strength, dosage_form AS dosageForm
      FROM medicines WHERE organization_id = ? ${cursor}
      ORDER BY id DESC LIMIT ?
    `, parameters);
    return rows;
  }
}
