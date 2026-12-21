import { Injectable } from "@nestjs/common";
import type { ResultSetHeader, RowDataPacket } from "mysql2/promise";
import { DatabaseService } from "../db/database.service";
import type { MedicineChanges, NewMedicine } from "../validation/admin.validation";

type MedicineRow = RowDataPacket & NewMedicine & { id: number };
const medicineFields = "id, name, strength, dosage_form AS dosageForm";
const selectMedicine = `SELECT ${medicineFields} FROM medicines WHERE organization_id = ? AND id = ?`;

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
      SELECT ${medicineFields}
      FROM medicines WHERE organization_id = ? ${cursor}
      ORDER BY id DESC LIMIT ?
    `, parameters);
    return rows;
  }

  async find(organizationId: number, id: number) {
    const [rows] = await this.database.execute<MedicineRow[]>(selectMedicine, [organizationId, id]);
    return rows.at(0);
  }

  async update(organizationId: number, id: number, changes: MedicineChanges) {
    return this.database.transaction(async (connection) => {
      await connection.execute(`
        UPDATE medicines
        SET name = COALESCE(?, name), strength = COALESCE(?, strength), dosage_form = COALESCE(?, dosage_form)
        WHERE organization_id = ? AND id = ?
      `, [changes.name ?? null, changes.strength ?? null, changes.dosageForm ?? null, organizationId, id]);
      const [rows] = await connection.execute<MedicineRow[]>(selectMedicine, [organizationId, id]);
      return rows.at(0);
    });
  }
}
