import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ActionForm } from "./action-form";

it("retiene el valor y anuncia un error recuperable", async () => {
  const user = userEvent.setup();
  const action = vi.fn(async () => ({ status: "error" as const, message: "Sin cupos." }));
  render(
    <ActionForm action={action}>
      <input name="nombre" aria-label="Nombre" />
      <button type="submit">Guardar</button>
    </ActionForm>,
  );
  await user.type(screen.getByLabelText("Nombre"), "Prueba");
  await user.click(screen.getByRole("button"));
  expect(await screen.findByRole("alert")).toHaveTextContent("Sin cupos.");
  expect(screen.getByLabelText("Nombre")).toHaveValue("Prueba");
});
