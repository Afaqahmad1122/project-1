import { Injectable } from "@nestjs/common";
import type { ResultSetHeader, RowDataPacket } from "mysql2/promise";
import { DatabaseService } from "../db/database.service";
import type { MedicineChanges, MedicinesQuery, NewMedicine } from "../validation/admin.validation";

type MedicineRow = RowDataPacket & NewMedicine & { id: number };
const medicineFields = "id, name, strength, dosage_form AS dosageForm, stock_quantity AS stockQuantity";
const selectMedicine = `SELECT ${medicineFields} FROM medicines WHERE organization_id = ? AND id = ?`;

@Injectable()
export class MedicinesRepository {
  constructor(private readonly database: DatabaseService) {}

  async create(organizationId: number, medicine: NewMedicine) {
    const [result] = await this.database.execute<ResultSetHeader>(`
      INSERT INTO medicines (organization_id, name, strength, dosage_form, stock_quantity) VALUES (?, ?, ?, ?, ?)
    `, [organizationId, medicine.name, medicine.strength, medicine.dosageForm, medicine.stockQuantity]);
    return { id: result.insertId, ...medicine };
  }

  async list(organizationId: number, { beforeId, limit, search, maxStock }: MedicinesQuery) {
    const filters = ["organization_id = ?"];
    const parameters: (string | number)[] = [organizationId];
    if (beforeId !== undefined) {
      filters.push("id < ?");
      parameters.push(beforeId);
    }
    if (search) {
      filters.push("LOCATE(?, name) > 0");
      parameters.push(search);
    }
    if (maxStock !== undefined) {
      filters.push("stock_quantity <= ?");
      parameters.push(maxStock);
    }
    const [rows] = await this.database.execute<MedicineRow[]>(`
      SELECT ${medicineFields}
      FROM medicines WHERE ${filters.join(" AND ")}
      ORDER BY id DESC LIMIT ?
    `, [...parameters, limit + 1]);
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
        SET name = COALESCE(?, name), strength = COALESCE(?, strength),
            dosage_form = COALESCE(?, dosage_form), stock_quantity = COALESCE(?, stock_quantity)
        WHERE organization_id = ? AND id = ?
      `, [changes.name ?? null, changes.strength ?? null, changes.dosageForm ?? null,
        changes.stockQuantity ?? null, organizationId, id]);
      const [rows] = await connection.execute<MedicineRow[]>(selectMedicine, [organizationId, id]);
      return rows.at(0);
    });
  }
}
