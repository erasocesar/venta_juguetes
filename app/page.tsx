"use client"

import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { ShoppingCart, User, ChevronLeft, ChevronRight, Plus, X, Upload, Edit, Trash2, Minus } from "lucide-react"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { supabase, supabaseAdmin } from "@/lib/supabase"

export default function HomePage() {
  const [cart, setCart] = useState<Array<{ id: number; name: string; price: number; quantity: number }>>([])
  const [currentImageIndex, setCurrentImageIndex] = useState<{ [key: number]: number }>({})
  const [showCart, setShowCart] = useState(false)
  const [showLogin, setShowLogin] = useState(false)
  const [isAdmin, setIsAdmin] = useState(false)
  const [loginData, setLoginData] = useState({ username: "", password: "" })
  const [purchaseConditions, setPurchaseConditions] = useState(
    "Los juguetes se venden en el estado en que se encuentran. No se aceptan devoluciones. El pago debe realizarse antes de la entrega. La entrega se coordina directamente con el vendedor.",
  )
  const [contactInfo, setContactInfo] = useState({
    fullName: "Cesar Eraso",
    phone: "+57 3182097611",
    email: "erasoc@gmail.com",
  })

  const [toys, setToys] = useState([])
  const [loading, setLoading] = useState(true)
  const [newProduct, setNewProduct] = useState({
    name: "",
    description: "",
    price: "",
    quantity: 1,
    images: [] as File[],
  })
  const [editingProduct, setEditingProduct] = useState<any>(null)
  const [showEditDialog, setShowEditDialog] = useState(false)

  useEffect(() => {
    loadToys()
    loadSettings()
    loadContactInfo() // Load contact info from Supabase
  }, [])

  const loadToys = async () => {
    try {
      setLoading(true)
      console.log("[v0] Starting to load toys from database")

      console.log("[v0] Supabase client configured:", !!supabaseAdmin)
      console.log("[v0] Querying table: Juguetes")

      const { data: juguetes, error: juguetesError } = await supabaseAdmin.from("Juguetes").select("*")

      console.log("[v0] Raw Supabase response:", { data: juguetes, error: juguetesError })
      console.log("[v0] Juguetes data type:", typeof juguetes)
      console.log("[v0] Juguetes is array:", Array.isArray(juguetes))
      console.log("[v0] Juguetes length:", juguetes?.length)

      if (juguetesError) {
        console.error("[v0] Error loading toys:", juguetesError)
        console.error("[v0] Error details:", JSON.stringify(juguetesError, null, 2))
        return
      }

      console.log("[v0] Loaded juguetes from database:", juguetes)
      if (juguetes && juguetes.length > 0) {
        console.log("[v0] First toy structure:", Object.keys(juguetes[0]))
      }

      // Get images for each toy
      const toysWithImages = await Promise.all(
        (juguetes || []).map(async (toy) => {
          console.log("[v0] Processing toy:", toy)

          const { data: images, error: imagesError } = await supabaseAdmin
            .from("imagenes_juguetes")
            .select("imagen_path")
            .eq("juguetes_id", toy.Id)

          if (imagesError) {
            console.error("Error loading images for toy:", toy.Id, imagesError)
          }

          console.log("[v0] Images for toy", toy.Id, ":", images)

          const imageUrls = (images || []).map((img) => img.imagen_path)

          const processedToy = {
            id: toy.Id,
            name: toy["Nombre del Producto"],
            description: toy.Descripcion,
            price: toy.Precio,
            quantity: toy.Cantidad,
            images: imageUrls.length > 0 ? imageUrls : ["/placeholder.svg"],
          }

          console.log("[v0] Processed toy:", processedToy)
          return processedToy
        }),
      )

      console.log("[v0] Final toys with images:", toysWithImages)
      setToys(toysWithImages)
    } catch (error) {
      console.error("Error loading toys:", error)
    } finally {
      setLoading(false)
    }
  }

  const loadSettings = () => {
    // Load settings from localStorage (these can stay local)
    const savedConditions = localStorage.getItem("el-rincon-de-isa-conditions")
    if (savedConditions) {
      setPurchaseConditions(savedConditions)
    }
  }

  const loadContactInfo = async () => {
    try {
      const { data, error } = await supabase.from("Datos_Contacto").select("*").limit(1)

      if (error) {
        console.error("Error loading contact info:", error)
        return
      }

      if (data && data.length > 0) {
        setContactInfo({
          fullName: data[0].Nombre_Completo || "Isabella García",
          phone: data[0].Celular || "+57 300 123 4567",
          email: data[0].email || "isa@elrincondeisa.com",
        })
      }
    } catch (error) {
      console.error("Error loading contact info:", error)
    }
  }

  const uploadImages = async (files: File[], toyId: number) => {
    const uploadedPaths = []
    console.log("[v0] Starting to upload", files.length, "images for toy", toyId)

    for (let i = 0; i < files.length; i++) {
      const file = files[i]
      const fileName = `${toyId}_${Date.now()}_${i}.${file.name.split(".").pop()}`
      console.log("[v0] Uploading file:", fileName)

      const { data, error } = await supabaseAdmin.storage.from("imagenes-juguetes").upload(fileName, file)

      if (error) {
        console.error("Error uploading image:", error)
        continue
      }

      console.log("[v0] Image uploaded successfully:", data)

      const { data: publicUrlData } = supabaseAdmin.storage.from("imagenes-juguetes").getPublicUrl(data.path)
      const fullImageUrl = publicUrlData.publicUrl
      console.log("[v0] Generated full image URL:", fullImageUrl)

      const { error: dbError } = await supabaseAdmin.from("imagenes_juguetes").insert({
        imagen_path: fullImageUrl, // Store full URL instead of just path
        juguetes_id: toyId,
      })

      if (dbError) {
        console.error("Error saving image reference:", dbError)
      } else {
        console.log("[v0] Image reference saved to database:", fullImageUrl)
        uploadedPaths.push(fullImageUrl)
      }
    }

    console.log("[v0] Upload complete. Uploaded paths:", uploadedPaths)
    return uploadedPaths
  }

  const createProduct = async () => {
    if (!newProduct.name || !newProduct.description || !newProduct.price) {
      alert("Por favor complete todos los campos")
      return
    }

    try {
      console.log("[v0] Creating product with data:", newProduct) // Add debug log

      const { data: toyData, error: toyError } = await supabaseAdmin
        .from("Juguetes")
        .insert({
          "Nombre del Producto": newProduct.name,
          Descripcion: newProduct.description,
          Precio: Number.parseInt(newProduct.price),
          Cantidad: newProduct.quantity,
        })
        .select()
        .single()

      if (toyError) {
        console.error("Error creating toy:", toyError)
        alert("Error al crear el producto")
        return
      }

      console.log("[v0] Toy created successfully:", toyData) // Add debug log

      if (newProduct.images.length > 0) {
        await uploadImages(newProduct.images, toyData.Id)
      }

      await loadToys()

      setNewProduct({ name: "", description: "", price: "", quantity: 1, images: [] })
      alert("Producto creado exitosamente")
    } catch (error) {
      console.error("Error creating product:", error)
      alert("Error al crear el producto")
    }
  }

  const updateProduct = async () => {
    if (!editingProduct.name || !editingProduct.description || !editingProduct.price) {
      alert("Por favor complete todos los campos")
      return
    }

    try {
      const { error: toyError } = await supabaseAdmin
        .from("Juguetes")
        .update({
          "Nombre del Producto": editingProduct.name,
          Descripcion: editingProduct.description,
          Precio: Number.parseInt(editingProduct.price),
          Cantidad: editingProduct.quantity,
        })
        .eq("Id", editingProduct.id)

      if (toyError) {
        console.error("Error updating toy:", toyError)
        alert("Error al actualizar el producto")
        return
      }

      if (editingProduct.newImages && editingProduct.newImages.length > 0) {
        await uploadImages(editingProduct.newImages, editingProduct.id)
      }

      await loadToys()

      setShowEditDialog(false)
      setEditingProduct(null)
      alert("Producto actualizado exitosamente")
    } catch (error) {
      console.error("Error updating product:", error)
      alert("Error al actualizar el producto")
    }
  }

  const deleteProduct = async (id: number) => {
    if (!confirm("¿Está seguro de que desea eliminar este producto?")) {
      return
    }

    try {
      const { data: images } = await supabaseAdmin.from("imagenes_juguetes").select("imagen_path").eq("juguetes_id", id) // Fixed column name from juguete_id to juguetes_id

      if (images) {
        const imagePaths = images.map((img) => img.imagen_path)
        if (imagePaths.length > 0) {
          await supabaseAdmin.storage.from("imagenes-juguetes").remove(imagePaths)
        }

        await supabaseAdmin.from("imagenes_juguetes").delete().eq("juguetes_id", id) // Fixed column name from juguete_id to juguetes_id
      }

      const { error } = await supabaseAdmin.from("Juguetes").delete().eq("Id", id)

      if (error) {
        console.error("Error deleting toy:", error)
        alert("Error al eliminar el producto")
        return
      }

      await loadToys()
      alert("Producto eliminado exitosamente")
    } catch (error) {
      console.error("Error deleting product:", error)
      alert("Error al eliminar el producto")
    }
  }

  const addToCart = (toy: (typeof toys)[0]) => {
    const cartItem = cart.find((item) => item.id === toy.id)
    const cartQuantity = cartItem ? cartItem.quantity : 0

    if (cartQuantity >= toy.quantity) {
      alert(`Solo hay ${toy.quantity} ${toy.quantity === 1 ? "producto" : "productos"}, no puede agregar más.`)
      return
    }

    setCart((prev) => {
      const existing = prev.find((item) => item.id === toy.id)
      if (existing) {
        return prev.map((item) => (item.id === toy.id ? { ...item, quantity: item.quantity + 1 } : item))
      }
      return [...prev, { id: toy.id, name: toy.name, price: toy.price, quantity: 1 }]
    })
  }

  const removeFromCart = (toyId: number) => {
    setCart((prev) => prev.filter((item) => item.id !== toyId))
  }

  const nextImage = (toyId: number, maxImages: number) => {
    setCurrentImageIndex((prev) => ({
      ...prev,
      [toyId]: ((prev[toyId] || 0) + 1) % maxImages,
    }))
  }

  const prevImage = (toyId: number, maxImages: number) => {
    setCurrentImageIndex((prev) => ({
      ...prev,
      [toyId]: ((prev[toyId] || 0) - 1 + maxImages) % maxImages,
    }))
  }

  const handleLogin = () => {
    if (loginData.username === "Marie" && loginData.password === "1108784") {
      setIsAdmin(true)
      setShowLogin(false)
      setLoginData({ username: "", password: "" })
    } else {
      alert("Credenciales incorrectas")
    }
  }

  const handlePhotoUpload = (files: FileList | null, isEditing = false) => {
    if (!files) return

    const currentImages = isEditing ? editingProduct.newImages || [] : newProduct.images
    const maxPhotos = 6

    if (currentImages.length >= maxPhotos) {
      alert(`Máximo ${maxPhotos} fotos permitidas`)
      return
    }

    const newImages = Array.from(files).slice(0, maxPhotos - currentImages.length)

    if (isEditing) {
      setEditingProduct((prev) => ({
        ...prev,
        newImages: [...(prev.newImages || []), ...newImages],
      }))
    } else {
      setNewProduct((prev) => ({
        ...prev,
        images: [...prev.images, ...newImages],
      }))
    }
  }

  const removePhoto = (index: number, isEditing = false) => {
    if (isEditing) {
      setEditingProduct((prev) => ({
        ...prev,
        newImages: (prev.newImages || []).filter((_, i) => i !== index),
      }))
    } else {
      setNewProduct((prev) => ({
        ...prev,
        images: prev.images.filter((_, i) => i !== index),
      }))
    }
  }

  const editProduct = (product: any) => {
    setEditingProduct({ ...product, newImages: [] })
    setShowEditDialog(true)
  }

  const saveConditions = (conditions: string) => {
    setPurchaseConditions(conditions)
    localStorage.setItem("el-rincon-de-isa-conditions", conditions)
    alert("Condiciones guardadas exitosamente")
  }

  const saveContactInfo = async (info: typeof contactInfo) => {
    try {
      const { data: existingData } = await supabaseAdmin.from("Datos_Contacto").select("*").limit(1)

      if (existingData && existingData.length > 0) {
        // Update existing record
        const { error } = await supabaseAdmin
          .from("Datos_Contacto")
          .update({
            Nombre_Completo: info.fullName,
            Celular: info.phone,
            email: info.email,
          })
          .eq("id", existingData[0].id)

        if (error) {
          console.error("Error updating contact info:", error)
          alert("Error al guardar la información de contacto")
          return
        }
      } else {
        // Insert new record
        const { error } = await supabaseAdmin.from("Datos_Contacto").insert({
          Nombre_Completo: info.fullName,
          Celular: info.phone,
          email: info.email,
        })

        if (error) {
          console.error("Error inserting contact info:", error)
          alert("Error al guardar la información de contacto")
          return
        }
      }

      setContactInfo(info)
      alert("Información de contacto guardada exitosamente")
    } catch (error) {
      console.error("Error saving contact info:", error)
      alert("Error al guardar la información de contacto")
    }
  }

  const cartTotal = cart.reduce((sum, item) => sum + item.price * item.quantity, 0)

  const PhotoUploadSection = ({ images, onUpload, onRemove, isEditing = false }) => (
    <div>
      <Label>Fotos (máximo 6)</Label>
      <div className="space-y-4">
        <div className="flex flex-wrap gap-4">
          {images.length < 6 && (
            <div className="w-24 h-24 border-2 border-dashed border-primary rounded-lg flex flex-col items-center justify-center cursor-pointer hover:bg-accent/50 transition-colors">
              <input
                type="file"
                multiple
                accept="image/*"
                className="hidden"
                id={isEditing ? "edit-photos" : "photos"}
                onChange={(e) => onUpload(e.target.files, isEditing)}
              />
              <label
                htmlFor={isEditing ? "edit-photos" : "photos"}
                className="cursor-pointer flex flex-col items-center"
              >
                <Upload className="w-6 h-6 text-primary mb-1" />
                <span className="text-xs text-primary font-medium">Seleccionar</span>
              </label>
            </div>
          )}

          {images.map((image, index) => (
            <div key={index} className="relative w-24 h-24">
              <img
                src={image instanceof File ? URL.createObjectURL(image) : image || "/placeholder.svg"}
                alt={`Foto ${index + 1}`}
                className="w-full h-full object-cover rounded-lg"
              />
              <button
                onClick={() => onRemove(index, isEditing)}
                className="absolute -top-2 -right-2 w-6 h-6 bg-red-500 text-white rounded-full flex items-center justify-center hover:bg-red-600 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  )

  if (loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto mb-4"></div>
          <p className="text-muted-foreground">Cargando juguetes...</p>
        </div>
      </div>
    )
  }

  if (showCart) {
    return (
      <div className="min-h-screen bg-background">
        <header className="bg-card border-b border-border p-4">
          <div className="max-w-6xl mx-auto flex items-center justify-between">
            <Button variant="ghost" onClick={() => setShowCart(false)} className="text-primary hover:text-primary/80">
              ← Volver a la tienda
            </Button>
            <h1 className="text-2xl font-bold text-primary font-fredoka">Carrito de Compras</h1>
          </div>
        </header>

        <main className="max-w-4xl mx-auto p-6">
          <div className="space-y-4">
            {cart.length === 0 ? (
              <p className="text-center text-muted-foreground py-8">Tu carrito está vacío</p>
            ) : (
              cart.map((item) => (
                <Card key={item.id}>
                  <CardContent className="p-4 flex justify-between items-center">
                    <div>
                      <h3 className="font-semibold">{item.name}</h3>
                      <p className="text-sm text-muted-foreground">Cantidad: {item.quantity}</p>
                      <p className="text-sm font-medium">${item.price.toLocaleString()} c/u</p>
                    </div>
                    <div className="flex items-center gap-4">
                      <p className="font-bold text-primary">${(item.price * item.quantity).toLocaleString()}</p>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => removeFromCart(item.id)}
                        className="text-red-600 hover:text-red-700 hover:bg-red-50"
                      >
                        Eliminar
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ))
            )}
          </div>

          <div className="mt-8 space-y-6">
            <div className="text-right">
              <p className="text-2xl font-bold text-primary">Total: ${cartTotal.toLocaleString()}</p>
            </div>

            <Card>
              <CardContent className="p-6">
                <h3 className="text-lg font-semibold mb-4">Condiciones de Compra</h3>
                <div className="bg-muted p-4 rounded-md">
                  <p className="text-sm leading-relaxed">{purchaseConditions}</p>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-6">
                <h3 className="text-lg font-semibold mb-4">Formas de Pago</h3>
                <div className="space-y-2">
                  <p>
                    <strong>Nequi:</strong> 318-6517626
                  </p>
                  <p>
                    <strong>Cuenta Bancaria:</strong> Bancolombia, Cuenta de Ahorro nro: 743-090539-51
                  </p>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-6">
                <h3 className="text-lg font-semibold mb-4">Datos de Contacto</h3>
                <div className="space-y-2">
                  <p>
                    <strong>Nombre:</strong> {contactInfo.fullName}
                  </p>
                  <p>
                    <strong>Celular:</strong> {contactInfo.phone}
                  </p>
                  <p>
                    <strong>Email:</strong> {contactInfo.email}
                  </p>
                </div>
              </CardContent>
            </Card>
          </div>
        </main>
      </div>
    )
  }

  if (isAdmin) {
    return (
      <div className="min-h-screen bg-background">
        <header className="bg-card border-b border-border p-4">
          <div className="max-w-6xl mx-auto flex items-center justify-between">
            <h1 className="text-2xl font-bold text-primary font-fredoka">Panel de Administración</h1>
            <Button
              variant="outline"
              onClick={() => setIsAdmin(false)}
              className="border-primary text-primary hover:bg-primary hover:text-primary-foreground"
            >
              Cerrar Sesión
            </Button>
          </div>
        </header>

        <main className="max-w-6xl mx-auto p-6">
          <div className="grid md:grid-cols-2 gap-8">
            <div className="space-y-6">
              <Card>
                <CardContent className="p-6">
                  <h2 className="text-xl font-semibold mb-4">Crear Producto</h2>
                  <div className="space-y-4">
                    <div>
                      <Label htmlFor="productName">Nombre del Producto</Label>
                      <Input
                        id="productName"
                        placeholder="Ej: Muñeca Vintage"
                        value={newProduct.name}
                        onChange={(e) => setNewProduct((prev) => ({ ...prev, name: e.target.value }))}
                      />
                    </div>
                    <div>
                      <Label htmlFor="productDesc">Descripción</Label>
                      <Input
                        id="productDesc"
                        placeholder="Descripción del juguete"
                        value={newProduct.description}
                        onChange={(e) => setNewProduct((prev) => ({ ...prev, description: e.target.value }))}
                      />
                    </div>
                    <div>
                      <Label htmlFor="productPrice">Precio</Label>
                      <Input
                        id="productPrice"
                        type="number"
                        placeholder="45000"
                        value={newProduct.price}
                        onChange={(e) => setNewProduct((prev) => ({ ...prev, price: e.target.value }))}
                      />
                    </div>
                    <div>
                      <Label htmlFor="productQuantity">Cantidad</Label>
                      <div className="flex items-center gap-2">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() =>
                            setNewProduct((prev) => ({ ...prev, quantity: Math.max(1, prev.quantity - 1) }))
                          }
                          disabled={newProduct.quantity <= 1}
                        >
                          <Minus className="w-4 h-4" />
                        </Button>
                        <Input
                          id="productQuantity"
                          type="number"
                          min="1"
                          value={newProduct.quantity}
                          onChange={(e) =>
                            setNewProduct((prev) => ({
                              ...prev,
                              quantity: Math.max(1, Number.parseInt(e.target.value) || 1),
                            }))
                          }
                          className="text-center w-20"
                        />
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => setNewProduct((prev) => ({ ...prev, quantity: prev.quantity + 1 }))}
                        >
                          <Plus className="w-4 h-4" />
                        </Button>
                      </div>
                    </div>
                    <PhotoUploadSection
                      images={newProduct.images}
                      onUpload={handlePhotoUpload}
                      onRemove={removePhoto}
                    />
                    <Button onClick={createProduct} className="w-full bg-primary hover:bg-primary/90">
                      Crear Producto
                    </Button>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardContent className="p-6">
                  <h2 className="text-xl font-semibold mb-4">Lista de Juguetes</h2>
                  <div className="space-y-4">
                    <div className="grid grid-cols-5 gap-4 font-semibold text-sm border-b pb-2">
                      <span>Número</span>
                      <span>Nombre</span>
                      <span>Precio</span>
                      <span>Cantidad</span>
                      <span>Acciones</span>
                    </div>
                    {toys.map((toy, index) => (
                      <div key={toy.id} className="grid grid-cols-5 gap-4 items-center py-2 border-b">
                        <span className="text-sm">{index + 1}</span>
                        <span className="text-sm font-medium">{toy.name}</span>
                        <span className="text-sm">${toy.price.toLocaleString()}</span>
                        <span className="text-sm">{toy.quantity}</span>
                        <div className="flex gap-2">
                          <Button size="sm" variant="outline" onClick={() => editProduct(toy)} className="text-xs">
                            <Edit className="w-3 h-3 mr-1" />
                            Modificar
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => deleteProduct(toy.id)}
                            className="text-xs text-red-600 hover:text-red-700"
                          >
                            <Trash2 className="w-3 h-3" />
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            </div>

            <div className="space-y-6">
              <Card>
                <CardContent className="p-6">
                  <h2 className="text-xl font-semibold mb-4">Condiciones de Compra</h2>
                  <div className="space-y-4">
                    <div>
                      <Label htmlFor="conditions">Condiciones de Compra</Label>
                      <textarea
                        id="conditions"
                        className="w-full p-3 border border-border rounded-md resize-none h-32"
                        placeholder="Escriba las condiciones de compra aquí..."
                        defaultValue={purchaseConditions}
                        onChange={(e) => setPurchaseConditions(e.target.value)}
                      />
                    </div>
                    <Button
                      className="w-full bg-secondary hover:bg-secondary/90"
                      onClick={() => saveConditions(purchaseConditions)}
                    >
                      Guardar Condiciones
                    </Button>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardContent className="p-6">
                  <h2 className="text-xl font-semibold mb-4">Datos de Contacto</h2>
                  <div className="space-y-4">
                    <div>
                      <Label htmlFor="fullName">Nombre Completo</Label>
                      <Input
                        id="fullName"
                        placeholder="Isabella García"
                        value={contactInfo.fullName}
                        onChange={(e) => setContactInfo((prev) => ({ ...prev, fullName: e.target.value }))}
                      />
                    </div>
                    <div>
                      <Label htmlFor="phone">Celular</Label>
                      <Input
                        id="phone"
                        placeholder="+57 300 123 4567"
                        value={contactInfo.phone}
                        onChange={(e) => setContactInfo((prev) => ({ ...prev, phone: e.target.value }))}
                      />
                    </div>
                    <div>
                      <Label htmlFor="email">Correo Electrónico</Label>
                      <Input
                        id="email"
                        type="email"
                        placeholder="isa@elrincondeisa.com"
                        value={contactInfo.email}
                        onChange={(e) => setContactInfo((prev) => ({ ...prev, email: e.target.value }))}
                      />
                    </div>
                    <Button
                      className="w-full bg-secondary hover:bg-secondary/90"
                      onClick={() => saveContactInfo(contactInfo)}
                    >
                      Guardar Contacto
                    </Button>
                  </div>
                </CardContent>
              </Card>
            </div>
          </div>

          <Dialog open={showEditDialog} onOpenChange={setShowEditDialog}>
            <DialogContent className="max-w-md">
              <DialogHeader>
                <DialogTitle>Modificar Producto</DialogTitle>
              </DialogHeader>
              {editingProduct && (
                <div className="space-y-4">
                  <div>
                    <Label htmlFor="editName">Nombre del Producto</Label>
                    <Input
                      id="editName"
                      value={editingProduct.name}
                      onChange={(e) => setEditingProduct((prev) => ({ ...prev, name: e.target.value }))}
                    />
                  </div>
                  <div>
                    <Label htmlFor="editDesc">Descripción</Label>
                    <Input
                      id="editDesc"
                      value={editingProduct.description}
                      onChange={(e) => setEditingProduct((prev) => ({ ...prev, description: e.target.value }))}
                    />
                  </div>
                  <div>
                    <Label htmlFor="editPrice">Precio</Label>
                    <Input
                      id="editPrice"
                      type="number"
                      value={editingProduct.price}
                      onChange={(e) => setEditingProduct((prev) => ({ ...prev, price: e.target.value }))}
                    />
                  </div>
                  <div>
                    <Label htmlFor="editQuantity">Cantidad</Label>
                    <div className="flex items-center gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() =>
                          setEditingProduct((prev) => ({ ...prev, quantity: Math.max(1, prev.quantity - 1) }))
                        }
                        disabled={editingProduct.quantity <= 1}
                      >
                        <Minus className="w-4 h-4" />
                      </Button>
                      <Input
                        id="editQuantity"
                        type="number"
                        min="1"
                        value={editingProduct.quantity}
                        onChange={(e) =>
                          setEditingProduct((prev) => ({
                            ...prev,
                            quantity: Math.max(1, Number.parseInt(e.target.value) || 1),
                          }))
                        }
                        className="text-center w-20"
                      />
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => setEditingProduct((prev) => ({ ...prev, quantity: prev.quantity + 1 }))}
                      >
                        <Plus className="w-4 h-4" />
                      </Button>
                    </div>
                  </div>
                  <PhotoUploadSection
                    images={editingProduct.newImages || []}
                    onUpload={handlePhotoUpload}
                    onRemove={removePhoto}
                    isEditing={true}
                  />
                  <div className="flex gap-2">
                    <Button onClick={updateProduct} className="flex-1 bg-primary hover:bg-primary/90">
                      Actualizar
                    </Button>
                    <Button variant="outline" onClick={() => setShowEditDialog(false)} className="flex-1">
                      Cancelar
                    </Button>
                  </div>
                </div>
              )}
            </DialogContent>
          </Dialog>
        </main>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="bg-card border-b border-border p-4">
        <div className="max-w-6xl mx-auto flex items-center justify-between">
          <h1 className="text-3xl font-bold text-primary font-fredoka">El Rincón de Isa</h1>
          <div className="flex items-center gap-4">
            <Dialog open={showLogin} onOpenChange={setShowLogin}>
              <DialogTrigger asChild>
                <Button
                  variant="outline"
                  size="sm"
                  className="border-primary text-primary hover:bg-primary hover:text-primary-foreground bg-transparent"
                >
                  <User className="w-4 h-4 mr-2" />
                  Sign In
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Iniciar Sesión - Administradores</DialogTitle>
                </DialogHeader>
                <div className="space-y-4">
                  <div>
                    <Label htmlFor="username">Usuario</Label>
                    <Input
                      id="username"
                      value={loginData.username}
                      onChange={(e) => setLoginData((prev) => ({ ...prev, username: e.target.value }))}
                    />
                  </div>
                  <div>
                    <Label htmlFor="password">Contraseña</Label>
                    <Input
                      id="password"
                      type="password"
                      value={loginData.password}
                      onChange={(e) => setLoginData((prev) => ({ ...prev, password: e.target.value }))}
                    />
                  </div>
                  <Button onClick={handleLogin} className="w-full bg-primary hover:bg-primary/90">
                    Iniciar Sesión
                  </Button>
                </div>
              </DialogContent>
            </Dialog>

            <Button onClick={() => setShowCart(true)} className="bg-primary hover:bg-primary/90">
              <ShoppingCart className="w-4 h-4 mr-2" />
              Carrito ({cart.reduce((sum, item) => sum + item.quantity, 0)})
            </Button>
          </div>
        </div>
      </header>

      {/* Banner */}
      <section className="bg-gradient-to-r from-accent to-muted py-12">
        <div className="max-w-4xl mx-auto text-center px-6">
          <h2 className="text-4xl font-bold text-primary mb-4 font-fredoka">¡Bienvenidos a El Rincón de Isa!</h2>
          <p className="text-lg text-foreground">
            Esta aplicación se creó para vender los juguetes de la infancia de Isa. Cada juguete tiene una historia
            especial y busca un nuevo hogar donde crear más recuerdos.
          </p>
        </div>
      </section>

      {/* Products */}
      <main className="max-w-6xl mx-auto p-6">
        <h3 className="text-2xl font-semibold text-center mb-8 text-primary font-fredoka">Juguetes Disponibles</h3>

        {toys.length === 0 ? (
          <div className="text-center py-12">
            <p className="text-muted-foreground text-lg">No hay juguetes disponibles en este momento.</p>
            <p className="text-muted-foreground text-sm mt-2">
              Los administradores pueden agregar productos desde el panel de administración.
            </p>
          </div>
        ) : (
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
            {toys.map((toy) => {
              const currentIndex = currentImageIndex[toy.id] || 0
              const cartItem = cart.find((item) => item.id === toy.id)
              const cartQuantity = cartItem ? cartItem.quantity : 0
              const availableQuantity = toy.quantity - cartQuantity

              return (
                <Card key={toy.id} className="overflow-hidden hover:shadow-lg transition-shadow">
                  <div className="relative">
                    <img
                      src={toy.images[currentIndex] || "/placeholder.svg"}
                      alt={toy.name}
                      className="w-full h-64 object-cover"
                    />
                    {toy.images.length > 1 && (
                      <>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="absolute left-2 top-1/2 -translate-y-1/2 bg-white/80 hover:bg-white"
                          onClick={() => prevImage(toy.id, toy.images.length)}
                        >
                          <ChevronLeft className="w-4 h-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="absolute right-2 top-1/2 -translate-y-1/2 bg-white/80 hover:bg-white"
                          onClick={() => nextImage(toy.id, toy.images.length)}
                        >
                          <ChevronRight className="w-4 h-4" />
                        </Button>
                      </>
                    )}
                    <Badge className="absolute top-2 right-2 bg-primary text-primary-foreground">
                      ${toy.price.toLocaleString()}
                    </Badge>
                    <Badge className="absolute top-2 left-2 bg-secondary text-secondary-foreground">
                      Disponible: {availableQuantity}
                    </Badge>
                  </div>

                  <CardContent className="p-4">
                    <h4 className="font-semibold text-lg mb-2">{toy.name}</h4>
                    <p className="text-muted-foreground text-sm mb-4">{toy.description}</p>

                    <div className="flex gap-2">
                      <Button
                        onClick={() => addToCart(toy)}
                        className="flex-1 bg-primary hover:bg-primary/90"
                        disabled={availableQuantity === 0}
                      >
                        <Plus className="w-4 h-4 mr-2" />
                        {availableQuantity === 0 ? "Agotado" : "Agregar"}
                      </Button>
                      <Button
                        variant="outline"
                        onClick={() => setShowCart(true)}
                        className="border-primary text-primary hover:bg-primary hover:text-primary-foreground"
                      >
                        Ver Carrito
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              )
            })}
          </div>
        )}
      </main>
    </div>
  )
}
