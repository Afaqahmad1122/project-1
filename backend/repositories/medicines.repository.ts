import { Injectable } from "@nestjs/common";
import type { ResultSetHeader, RowDataPacket } from "mysql2/promise";
import { DatabaseService } from "../db/database.service";
import type { MedicineChanges, MedicinesQuery, NewMedicine } from "../validation/admin.validation";

type MedicineRow = RowDataPacket & Omit<NewMedicine, "stockChangeNote"> & { id: number };
type StockChangeRow = RowDataPacket & {
  id: number;
  previousQuantity: number;
  newQuantity: number;
  changedAt: Date;
  changedByEmail: string | null;
  note: string | null;
};
const medicineFields = "id, name, strength, dosage_form AS dosageForm, stock_quantity AS stockQuantity";
const selectMedicine = `SELECT ${medicineFields} FROM medicines WHERE organization_id = ? AND id = ?`;
const insertStockChange = `
  INSERT INTO medicine_stock_changes (medicine_id, previous_quantity, new_quantity, changed_by_user_id, note)
  VALUES (?, ?, ?, ?, ?)
`;

@Injectable()
export class MedicinesRepository {
  constructor(private readonly database: DatabaseService) {}

  async create(organizationId: number, { stockChangeNote, ...medicine }: NewMedicine, changedByUserId: number) {
    return this.database.transaction(async (connection) => {
      const [result] = await connection.execute<ResultSetHeader>(`
        INSERT INTO medicines (organization_id, name, strength, dosage_form, stock_quantity) VALUES (?, ?, ?, ?, ?)
      `, [organizationId, medicine.name, medicine.strength, medicine.dosageForm, medicine.stockQuantity]);
      if (medicine.stockQuantity > 0) {
        await connection.execute(insertStockChange, [result.insertId, 0, medicine.stockQuantity, changedByUserId, stockChangeNote || null]);
      }
      return { id: result.insertId, ...medicine };
    });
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

  async listStockChanges(organizationId: number, id: number) {
    const [rows] = await this.database.execute<StockChangeRow[]>(`
      SELECT c.id, c.previous_quantity AS previousQuantity, c.new_quantity AS newQuantity,
             c.changed_at AS changedAt, u.email AS changedByEmail, c.note
      FROM medicines m JOIN medicine_stock_changes c ON c.medicine_id = m.id
      LEFT JOIN auth_users u ON u.id = c.changed_by_user_id AND u.organization_id = m.organization_id
      WHERE m.organization_id = ? AND m.id = ?
      ORDER BY c.id DESC LIMIT 20
    `, [organizationId, id]);
    return rows;
  }

  async update(organizationId: number, id: number, changes: MedicineChanges, changedByUserId: number) {
    return this.database.transaction(async (connection) => {
      const [[current]] = await connection.execute<MedicineRow[]>(`${selectMedicine} FOR UPDATE`, [organizationId, id]);
      if (!current) return;

      await connection.execute(`
        UPDATE medicines
        SET name = COALESCE(?, name), strength = COALESCE(?, strength),
            dosage_form = COALESCE(?, dosage_form), stock_quantity = COALESCE(?, stock_quantity)
        WHERE organization_id = ? AND id = ?
      `, [changes.name ?? null, changes.strength ?? null, changes.dosageForm ?? null,
        changes.stockQuantity ?? null, organizationId, id]);
      const [[updated]] = await connection.execute<MedicineRow[]>(selectMedicine, [organizationId, id]);
      if (updated.stockQuantity !== current.stockQuantity) {
        await connection.execute(insertStockChange, [id, current.stockQuantity, updated.stockQuantity,
          changedByUserId, changes.stockChangeNote || null]);
      }
      return updated;
    });
  }
}
