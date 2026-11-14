export async function asegurarRegistroCatalogo(modelo, filtro, documento) {
    // El índice único debe estar listo incluso en una base recién creada.
    await modelo.init();

    try {
        const resultado = await modelo.updateOne(
            filtro,
            { $setOnInsert: documento },
            { upsert: true, runValidators: true },
        );
        return resultado.upsertedCount === 1;
    } catch (error) {
        const campos = Object.keys(filtro);
        const indice = Object.keys(error.keyPattern ?? {});
        const mismaClave = campos.length === indice.length && campos.every(campo => indice.includes(campo));

        // Otra instancia puede haber insertado la misma entrada durante el upsert.
        if (error.code === 11000 && mismaClave && await modelo.exists(filtro)) return false;
        throw error;
    }
}
