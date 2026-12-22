# Cambios

Lo más reciente va primero. En negrita, lo que puede cambiar un resultado anterior.

## 2026-12-21

- **Un archivo con coma y espacio (`0.5, 0.10`) perdía las filas con tiempo decimal.** Si analizaste datos así, vuelve a cargarlos.
- `0,5,1,2` ya no se toma como tiempo 0 y descenso 5: se salta. Los tiempos como `1.200` que rompen la serie se saltan con un aviso.
- El aviso dice qué filas no se entendieron.
- Usa `geo-nucleo` 0.2.0 para lo común con las otras herramientas.
- El AICc cuenta la varianza de los residuos como parámetro. **Las diferencias entre modelos cambian un poco**; en el ejemplo de Fetter ya no favorecen a Hantush.
- Cooper-Jacob y recuperación rechazan pendientes no positivas.
- El estado que llega por enlace se valida y se escapa.
- Vista en celular sin desbordes.
- Política de seguridad de contenido en la página y pruebas automáticas en cada cambio.
