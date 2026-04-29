import { useContext, useEffect, useState } from "react";
import "./List.css";
import axios from "axios";
import { toast } from "react-toastify";
import { Pencil, Trash2, X } from "lucide-react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { assets } from "../../assets/assets";
import { StoreContext } from "../../context/StoreContext";

const categories = [
  "Salad",
  "Rolls",
  "Deserts",
  "Sandwich",
  "Cake",
  "Pure Veg",
  "Pasta",
  "Noodles",
];

const List = ({ url }) => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { token, admin } = useContext(StoreContext);
  const [list, setList] = useState([]);
  const [editFood, setEditFood] = useState(null);
  const [editImage, setEditImage] = useState(false);
  const [editImagePreview, setEditImagePreview] = useState("");
  const [editData, setEditData] = useState({
    name: "",
    description: "",
    price: "",
    category: "Salad",
  });

  const getFoodImage = (image) => {
    if (!image) {
      return assets.upload_area;
    }

    return image.startsWith("http") ? image : `${url}/images/${image}`;
  };

  const fetchList = async () => {
    const response = await axios.get(`${url}/api/food/list`);
    if (response.data.success) {
      setList(response.data.data);
    } else {
      toast.error("Error");
    }
  };

  const removeFood = async (foodId) => {
    const response = await axios.post(
      `${url}/api/food/remove`,
      { id: foodId },
      { headers: { token } }
    );
    await fetchList();
    if (response.data.success) {
      toast.success(response.data.message);
    } else {
      toast.error("Error");
    }
  };

  const openEditModal = (item) => {
    setSearchParams({ edit: item._id });
  };

  const closeEditModal = () => {
    setSearchParams({});
    setEditFood(null);
    setEditImage(false);
    setEditImagePreview("");
  };

  const onEditChangeHandler = (event) => {
    const { name, value } = event.target;
    setEditData((data) => ({ ...data, [name]: value }));
  };

  const onEditImageChange = (event) => {
    const file = event.target.files[0];
    if (!file) {
      return;
    }

    setEditImage(file);
    setEditImagePreview(URL.createObjectURL(file));
  };

  const onUpdateHandler = async (event) => {
    event.preventDefault();

    if (!editFood) {
      return;
    }

    const formData = new FormData();
    formData.append("id", editFood._id);
    formData.append("name", editData.name);
    formData.append("description", editData.description);
    formData.append("price", Number(editData.price));
    formData.append("category", editData.category);

    if (editImage) {
      formData.append("image", editImage);
    }

    const response = await axios.post(`${url}/api/food/update`, formData, {
      headers: { token },
    });

    if (response.data.success) {
      toast.success(response.data.message);
      await fetchList();
      closeEditModal();
    } else {
      toast.error(response.data.message);
    }
  };

  useEffect(() => {
    if (!token || !admin) {
      toast.error("Please Login First");
      navigate("/");
      return;
    }

    fetchList();
  }, [admin, token, navigate]);

  useEffect(() => {
    const editId = searchParams.get("edit");
    const selectedFood = list.find((item) => item._id === editId);

    if (!editId) {
      setEditFood(null);
      return;
    }

    if (selectedFood) {
      setEditFood(selectedFood);
      setEditImage(false);
      setEditImagePreview(getFoodImage(selectedFood.image));
      setEditData({
        name: selectedFood.name,
        description: selectedFood.description,
        price: selectedFood.price,
        category: selectedFood.category,
      });
    }
  }, [list, searchParams, url]);

  useEffect(() => {
    return () => {
      if (editImagePreview.startsWith("blob:")) {
        URL.revokeObjectURL(editImagePreview);
      }
    };
  }, [editImagePreview]);

  return (
    <div className="list add flex-col">
      <p>All Food List</p>
      <div className="list-table">
        <div className="list-table-format title">
          <b>Image</b>
          <b>Name</b>
          <b>Category</b>
          <b>Price</b>
          <b>Action</b>
        </div>
        {list.map((item) => {
          return (
            <div key={item._id} className="list-table-format">
              <img src={getFoodImage(item.image)} alt={item.name} />
              <p>{item.name}</p>
              <p>{item.category}</p>
              <p>Rs. {item.price}</p>
              <div className="list-action-buttons">
                <button
                  className="edit-action"
                  type="button"
                  onClick={() => openEditModal(item)}
                  aria-label={`Edit ${item.name}`}
                >
                  <Pencil size={17} />
                </button>
                <button
                  className="delete-action"
                  type="button"
                  onClick={() => removeFood(item._id)}
                  aria-label={`Delete ${item.name}`}
                >
                  <Trash2 size={17} />
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {editFood && (
        <div className="edit-modal-overlay">
          <div className="edit-modal">
            <div className="edit-modal-header">
              <div>
                <p>Edit Item</p>
                <h3>{editFood.name}</h3>
              </div>
              <button type="button" onClick={closeEditModal} aria-label="Close edit modal">
                <X size={20} />
              </button>
            </div>

            <form onSubmit={onUpdateHandler} className="edit-form">
              <div className="edit-img-upload flex-col">
                <p>Upload image</p>
                <label htmlFor="edit-image">
                  <img src={editImagePreview || assets.upload_area} alt="Food preview" />
                </label>
                <input
                  onChange={onEditImageChange}
                  type="file"
                  id="edit-image"
                  accept="image/*"
                  hidden
                />
              </div>

              <div className="edit-product-name flex-col">
                <p>Product name</p>
                <input
                  onChange={onEditChangeHandler}
                  value={editData.name}
                  type="text"
                  name="name"
                  placeholder="Type here"
                  required
                />
              </div>

              <div className="edit-product-description flex-col">
                <p>Product description</p>
                <textarea
                  onChange={onEditChangeHandler}
                  value={editData.description}
                  name="description"
                  rows="4"
                  placeholder="Write content here"
                  required
                ></textarea>
              </div>

              <div className="edit-category-price">
                <div className="edit-category flex-col">
                  <p>Product category</p>
                  <select
                    name="category"
                    required
                    onChange={onEditChangeHandler}
                    value={editData.category}
                  >
                    {categories.map((category) => (
                      <option key={category} value={category}>
                        {category}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="edit-price flex-col">
                  <p>Product price</p>
                  <input
                    onChange={onEditChangeHandler}
                    value={editData.price}
                    type="number"
                    name="price"
                    placeholder="Rs. 200"
                    required
                  />
                </div>
              </div>

              <div className="edit-modal-actions">
                <button type="button" className="cancel-edit-btn" onClick={closeEditModal}>
                  Cancel
                </button>
                <button type="submit" className="update-edit-btn">
                  Update Item
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default List;
